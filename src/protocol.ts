/**
 * postMessage protocol between this plugin and the hosted Obsidian embed page
 * (apps/web/components/ObsidianEmbedApp.tsx in the pdf-redaction repo) — keep
 * the string literals identical.
 */

export const EMBED_MESSAGE = {
	/** embed -> plugin; carries the embed's current `locale`. */
	READY: 'pdf-redaction:obsidian:ready',
	/** plugin -> embed; `mode`, `accessToken` (absent when signed out). */
	INIT: 'pdf-redaction:obsidian:init',
	/** plugin -> embed; a refreshed `accessToken`. */
	TOKEN: 'pdf-redaction:obsidian:token',
	/** embed -> plugin; the backend rejected the token: send a fresh one. */
	TOKEN_REQUEST: 'pdf-redaction:obsidian:token-request',
	LOAD_FILE: 'pdf-redaction:obsidian:load-file',
	REDACTION_COMPLETE: 'pdf-redaction:obsidian:redaction-complete',
	/** embed -> plugin; the user pressed "Sign in" inside the embed. */
	LOGIN_REQUEST: 'pdf-redaction:obsidian:login-request',
	ERROR: 'pdf-redaction:obsidian:error',
} as const;

export type EmbedMode = 'full' | 'auto';

export const LOCALES = [
	{ code: 'en', label: 'English' },
	{ code: 'de', label: 'Deutsch' },
	{ code: 'es', label: 'Español' },
	{ code: 'pl', label: 'Polski' },
] as const;

export function isSupportedLocale(code: string): boolean {
	return LOCALES.some((l) => l.code === code);
}

export function buildEmbedUrl(baseUrl: string, locale: string): string {
	return new URL(`/${locale}/obsidian/embed/`, baseUrl).toString();
}
