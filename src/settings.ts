import { App, PluginSettingTab, Setting } from 'obsidian';
import PdfRedactionPlugin from './main';
import { EmbedMode, LOCALES } from './protocol';

export interface PdfRedactionSettings {
	baseUrl: string;
	/** Backend API; set by the browser sign-in. */
	apiUrl: string;
	mode: EmbedMode;
	locale: string;
	/** Shown in settings; the tokens themselves live in secret storage. */
	accountEmail: string;
}

export const DEFAULT_SETTINGS: PdfRedactionSettings = {
	baseUrl: 'https://pdf-redaction.com',
	apiUrl: 'https://backend.pdf-redaction.com',
	mode: 'full',
	locale: 'en',
	accountEmail: '',
};

export class PdfRedactionSettingTab extends PluginSettingTab {
	plugin: PdfRedactionPlugin;

	constructor(app: App, plugin: PdfRedactionPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		const login = this.plugin.login;
		const signedIn = login.isSignedIn();
		const pending = login.isPending();
		this.plugin.refreshSettingsTab = () => this.display();

		const account = new Setting(containerEl)
			.setName('Account')
			.setDesc(
				pending
					? 'Waiting for you to finish signing in in your browser...'
					: signedIn
						? `Signed in${this.plugin.settings.accountEmail ? ` as ${this.plugin.settings.accountEmail}` : ''}. Documents use your PDF redaction plan and limits.`
						: 'Sign in with your browser to connect your PDF redaction account.',
			);
		if (pending) {
			account.addButton((button) =>
				button.setButtonText('Cancel').onClick(() => login.cancel()),
			);
		} else {
			account.addButton((button) => {
					button
						.setButtonText(signedIn ? 'Switch account' : 'Sign in with browser')
						.onClick(() => void login.start());
					if (!signedIn) button.setCta();
					return button;
			});
			if (signedIn) {
				account.addButton((button) =>
					button.setButtonText('Sign out').onClick(() => login.signOut()),
				);
			}
		}

		new Setting(containerEl)
			.setName('Base URL')
			.setDesc('PDF Redaction deployment serving the widget.')
			.addText((text) =>
				text
					.setPlaceholder(DEFAULT_SETTINGS.baseUrl)
					.setValue(this.plugin.settings.baseUrl)
					.onChange(async (value) => {
						this.plugin.settings.baseUrl =
							value.trim() || DEFAULT_SETTINGS.baseUrl;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName('Mode')
			.setDesc(
				'Full: manual review of detected PII before redacting. Auto: one-click redact and download.',
			)
			.addDropdown((dropdown) =>
				dropdown
					.addOption('full', 'Full (manual review)')
					.addOption('auto', 'Auto (one-click)')
					.setValue(this.plugin.settings.mode)
					.onChange(async (value) => {
						this.plugin.settings.mode = value as EmbedMode;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName('Language')
			.setDesc('Language of the editor. Also changes when you switch it inside the editor.')
			.addDropdown((dropdown) => {
				for (const { code, label } of LOCALES) dropdown.addOption(code, label);
				dropdown
					.setValue(this.plugin.settings.locale)
					.onChange((value) => this.plugin.setLocale(value));
			});
	}
}
