import { Notice, requestUrl, requireApiVersion } from 'obsidian';
import type PdfRedactionPlugin from './main';

/** Action name in obsidian://pdf-redaction-auth?... — must match the web page. */
export const AUTH_PROTOCOL_ACTION = 'pdf-redaction-auth';
const REFRESH_SECRET_ID = 'pdf-redaction-refresh-token';
const LOGIN_PATH = '/obsidian/authorize/';
const STATE_TTL_MS = 10 * 60 * 1000;
// Access tokens live 60 minutes; renew with plenty of margin.
const ACCESS_TOKEN_TTL_MS = 60 * 60 * 1000;
const REFRESH_MARGIN_MS = 10 * 60 * 1000;

function base64Url(bytes: Uint8Array): string {
	let binary = '';
	for (const b of bytes) binary += String.fromCharCode(b);
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomString(byteLength: number): string {
	const bytes = new Uint8Array(byteLength);
	crypto.getRandomValues(bytes);
	return base64Url(bytes);
}

async function challengeFor(verifier: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
	return base64Url(new Uint8Array(digest));
}

/**
 * Browser login. The sign-in page hands the account's tokens back through
 * Obsidian's protocol handler: the refresh token is kept in Obsidian's secret
 * storage (never in data.json), the access token only in memory. Obsidian older
 * than 1.11.4 has no secret storage, so the refresh token stays in memory too
 * and the user signs in again after a restart.
 */
interface TokenResponse {
	access?: string;
	refresh?: string;
	user?: { email?: string; username?: string };
}

/** Not response.json: a server error page is HTML and would throw. */
function parseTokenResponse(text: string): TokenResponse | null {
	try {
		return JSON.parse(text) as TokenResponse;
	} catch {
		return null;
	}
}

export class BrowserLogin {
	private pending: { state: string; verifier: string; createdAt: number } | null = null;
	private accessToken: string | null = null;
	private accessExpiresAt = 0;
	private refreshing: Promise<string | null> | null = null;
	/** Stands in for secret storage on Obsidian older than 1.11.4. */
	private memoryRefreshToken: string | null = null;

	constructor(private plugin: PdfRedactionPlugin) {}

	isSignedIn(): boolean {
		return !!this.getRefreshToken();
	}

	/** A browser sign-in was started and has not come back yet. */
	isPending(): boolean {
		return !!this.pending && Date.now() - this.pending.createdAt < STATE_TTL_MS;
	}

	async start(): Promise<void> {
		const state = randomString(24);
		// PKCE: only the challenge leaves the plugin; the verifier proves later
		// that whoever trades the code is the one who started the sign-in.
		const verifier = randomString(32);
		this.pending = { state, verifier, createdAt: Date.now() };
		const url = new URL(LOGIN_PATH, this.plugin.settings.baseUrl);
		url.searchParams.set('state', state);
		url.searchParams.set('challenge', await challengeFor(verifier));
		window.open(url.toString());
		new Notice('PDF redaction: finish signing in in your browser.');
		this.plugin.refreshSettingsTab();
	}

	cancel(): void {
		this.pending = null;
		this.plugin.refreshSettingsTab();
	}

	signOut(): void {
		this.setRefreshToken('');
		this.plugin.settings.accountEmail = '';
		void this.plugin.saveSettings();
		this.accessToken = null;
		this.accessExpiresAt = 0;
		this.plugin.onAuthChanged();
	}

	/** Handler for obsidian://pdf-redaction-auth?state=...&code=...&api=... */
	handleCallback = async (params: Record<string, string>): Promise<void> => {
		const pending = this.pending;
		this.pending = null;
		if (
			!pending ||
			Date.now() - pending.createdAt > STATE_TTL_MS ||
			params.state !== pending.state ||
			!params.code
		) {
			new Notice('PDF redaction: sign-in failed or expired. Please try again.');
			this.plugin.refreshSettingsTab();
			return;
		}
		if (params.api && /^https?:\/\//.test(params.api)) {
			this.plugin.settings.apiUrl = params.api.replace(/\/+$/, '');
		}
		try {
			const response = await requestUrl({
				url: `${this.plugin.settings.apiUrl}/api/obsidian-auth/token/`,
				method: 'POST',
				contentType: 'application/json',
				body: JSON.stringify({ code: params.code, code_verifier: pending.verifier }),
				throw: false,
			});
			const body = parseTokenResponse(response.text);
			if (response.status !== 200 || !body?.access || !body.refresh) {
				throw new Error(
					`token exchange failed (HTTP ${response.status}) at ${this.plugin.settings.apiUrl}`,
				);
			}
			this.setRefreshToken(body.refresh);
			this.accessToken = body.access;
			this.accessExpiresAt = Date.now() + ACCESS_TOKEN_TTL_MS;
			this.plugin.settings.accountEmail = body.user?.email || body.user?.username || '';
			await this.plugin.saveSettings();
			new Notice('PDF redaction: signed in.');
			this.plugin.onAuthChanged();
		} catch (error) {
			console.error('PDF Redaction: sign-in failed', error);
			new Notice('PDF redaction: sign-in failed. Please try again.');
			this.plugin.refreshSettingsTab();
		}
	};

	/** A valid access token, renewed from the refresh token when needed. */
	getAccessToken(force = false): Promise<string | null> {
		if (!force && this.accessToken && Date.now() < this.accessExpiresAt - REFRESH_MARGIN_MS) {
			return Promise.resolve(this.accessToken);
		}
		const refresh = this.getRefreshToken();
		if (!refresh) return Promise.resolve(null);
		if (!this.refreshing) {
			this.refreshing = this.refresh(refresh).finally(() => {
				this.refreshing = null;
			});
		}
		return this.refreshing;
	}

	private getRefreshToken(): string | null {
		if (requireApiVersion('1.11.4')) {
			return this.plugin.app.secretStorage.getSecret(REFRESH_SECRET_ID);
		}
		return this.memoryRefreshToken;
	}

	private setRefreshToken(token: string): void {
		if (requireApiVersion('1.11.4')) {
			this.plugin.app.secretStorage.setSecret(REFRESH_SECRET_ID, token);
		} else {
			this.memoryRefreshToken = token;
		}
	}

	private async refresh(refresh: string): Promise<string | null> {
		try {
			const response = await requestUrl({
				url: `${this.plugin.settings.apiUrl}/api/token/refresh/`,
				method: 'POST',
				contentType: 'application/json',
				body: JSON.stringify({ refresh }),
				throw: false,
			});
			const access = (response.json as { access?: string } | null)?.access;
			if (response.status === 200 && access) {
				this.accessToken = access;
				this.accessExpiresAt = Date.now() + ACCESS_TOKEN_TTL_MS;
				return access;
			}
			if (response.status === 401) {
				// The refresh token itself expired (30 days) or was revoked: a new login is needed.
				this.signOut();
				new Notice('PDF redaction: your session expired. Please sign in again.');
			}
		} catch (error) {
			console.error('PDF Redaction: token refresh failed', error);
		}
		return null;
	}
}
