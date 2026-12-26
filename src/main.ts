import { Plugin, TFile, WorkspaceLeaf } from 'obsidian';
import {
	DEFAULT_SETTINGS,
	PdfRedactionSettings,
	PdfRedactionSettingTab,
} from './settings';
import { AUTH_PROTOCOL_ACTION, BrowserLogin } from './auth';
import { isSupportedLocale } from './protocol';
import { PDF_REDACTION_VIEW_TYPE, PdfRedactionView } from './view';

export default class PdfRedactionPlugin extends Plugin {
	settings!: PdfRedactionSettings;
	login = new BrowserLogin(this);
	/** Set by the open settings tab so it can redraw on sign-in / language sync. */
	refreshSettingsTab: () => void = () => {};

	async onload() {
		await this.loadSettings();

		this.registerView(
			PDF_REDACTION_VIEW_TYPE,
			(leaf) => new PdfRedactionView(leaf, this),
		);

		this.addRibbonIcon('shield', 'Open PDF redaction', () => {
			void this.activateView();
		});

		this.addCommand({
			id: 'open-view',
			name: 'Open view',
			callback: () => {
				void this.activateView();
			},
		});

		this.addCommand({
			id: 'redact-active-pdf',
			name: 'Redact active PDF',
			checkCallback: (checking: boolean) => {
				const file = this.app.workspace.getActiveFile();
				if (!file || file.extension !== 'pdf') return false;
				if (!checking) {
					void this.activateView(file);
				}
				return true;
			},
		});

		this.registerEvent(
			this.app.workspace.on('file-menu', (menu, file) => {
				if (!(file instanceof TFile) || file.extension !== 'pdf') return;
				menu.addItem((item) => {
					item
						.setTitle('Redact with PDF redaction')
						.setIcon('shield')
						.onClick(() => void this.activateView(file));
				});
			}),
		);

		this.registerObsidianProtocolHandler(
			AUTH_PROTOCOL_ACTION,
			(params) => {
				void this.login.handleCallback(params);
			},
		);

		// Keep the embedded editor's access token fresh.
		this.registerInterval(
			window.setInterval(() => void this.pushTokens(), 5 * 60 * 1000),
		);

		this.addSettingTab(new PdfRedactionSettingTab(this.app, this));
	}

	onunload() {}

	async activateView(file?: TFile) {
		const { workspace } = this.app;

		const existing = workspace.getLeavesOfType(PDF_REDACTION_VIEW_TYPE);
		if (existing.length > 0) {
			const leaf = existing[0] as WorkspaceLeaf;
			if (file) {
				await leaf.setViewState({
					type: PDF_REDACTION_VIEW_TYPE,
					active: true,
					state: { filePath: file.path },
				});
			}
			await workspace.revealLeaf(leaf);
			return;
		}

		const leaf = workspace.getLeaf('tab');
		await leaf.setViewState({
			type: PDF_REDACTION_VIEW_TYPE,
			active: true,
			state: file ? { filePath: file.path } : undefined,
		});
		await workspace.revealLeaf(leaf);
	}

	async loadSettings() {
		const data = ((await this.loadData()) ?? {}) as Partial<PdfRedactionSettings> &
			Record<string, unknown>;
		// Older versions stored a widget API key; sign-in replaces it.
		if ('apiKey' in data || 'apiKeySecretId' in data) {
			delete data.apiKey;
			delete data.apiKeySecretId;
			await this.saveData(data);
		}
		this.settings = Object.assign({}, DEFAULT_SETTINGS, data);
		if (!isSupportedLocale(this.settings.locale)) {
			this.settings.locale = DEFAULT_SETTINGS.locale;
		}
	}

	private views(): PdfRedactionView[] {
		return this.app.workspace
			.getLeavesOfType(PDF_REDACTION_VIEW_TYPE)
			.map((leaf) => leaf.view)
			.filter((view): view is PdfRedactionView => view instanceof PdfRedactionView);
	}

	/**
	 * Single place the language changes: the settings dropdown and the switch
	 * inside the embed both end up here, so they stay in sync. The view that
	 * reported the change (`origin`) has already reloaded itself.
	 */
	async setLocale(locale: string, origin?: PdfRedactionView) {
		if (!isSupportedLocale(locale) || locale === this.settings.locale) return;
		this.settings.locale = locale;
		await this.saveSettings();
		for (const view of this.views()) {
			if (view !== origin) view.reload();
		}
		this.refreshSettingsTab();
	}

	/** Called after sign-in or sign-out. */
	onAuthChanged() {
		for (const view of this.views()) view.reload();
		this.refreshSettingsTab();
	}

	private async pushTokens() {
		const views = this.views();
		if (views.length === 0) return;
		const token = await this.login.getAccessToken();
		if (token) for (const view of views) view.sendToken(token);
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
