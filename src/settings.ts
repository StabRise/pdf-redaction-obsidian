import {
	App,
	PluginSettingTab,
	requireApiVersion,
	Setting,
	SettingDefinitionRender,
} from 'obsidian';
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
		plugin.refreshSettingsTab = () => this.refresh();
	}

	/**
	 * Used by Obsidian 1.13.0+, both to render the tab and for settings search.
	 * Older versions never call this and use display() instead.
	 */
	getSettingDefinitions(): SettingDefinitionRender[] {
		return [
			{
				name: 'Account',
				desc: this.accountDescription(),
				render: (setting) => this.renderAccountButtons(setting),
			},
			{
				name: 'Base URL',
				desc: 'PDF Redaction deployment serving the widget.',
				render: (setting) => {
					setting.addText((text) =>
						text
							.setPlaceholder(DEFAULT_SETTINGS.baseUrl)
							.setValue(this.plugin.settings.baseUrl)
							.onChange(async (value) => {
								this.plugin.settings.baseUrl =
									value.trim() || DEFAULT_SETTINGS.baseUrl;
								await this.plugin.saveSettings();
							}),
					);
				},
			},
			{
				name: 'Mode',
				desc: 'Full: manual review of detected PII before redacting. Auto: one-click redact and download.',
				render: (setting) => {
					setting.addDropdown((dropdown) =>
						dropdown
							.addOption('full', 'Full (manual review)')
							.addOption('auto', 'Auto (one-click)')
							.setValue(this.plugin.settings.mode)
							.onChange(async (value) => {
								this.plugin.settings.mode = value as EmbedMode;
								await this.plugin.saveSettings();
							}),
					);
				},
			},
			{
				name: 'Language',
				desc: 'Language of the editor. Also changes when you switch it inside the editor.',
				render: (setting) => {
					setting.addDropdown((dropdown) => {
						for (const { code, label } of LOCALES) dropdown.addOption(code, label);
						dropdown
							.setValue(this.plugin.settings.locale)
							.onChange((value) => this.plugin.setLocale(value));
					});
				},
			},
		];
	}

	/** Fallback for Obsidian older than 1.13.0: renders the same definitions. */
	display(): void {
		this.renderLegacy();
	}

	private renderLegacy(): void {
		const { containerEl } = this;
		containerEl.empty();

		for (const { name, desc, render } of this.getSettingDefinitions()) {
			const setting = new Setting(containerEl).setName(name);
			if (desc) setting.setDesc(desc);
			// The group argument only exists on 1.13.0+ and no row here uses it.
			(render as (setting: Setting) => void)(setting);
		}
	}

	/** Redraws after sign-in, sign-out or a language change. */
	private refresh(): void {
		if (requireApiVersion('1.13.0')) {
			this.update();
		} else {
			this.renderLegacy();
		}
	}

	private accountDescription(): string {
		const login = this.plugin.login;
		if (login.isPending()) {
			return 'Waiting for you to finish signing in in your browser...';
		}
		if (!login.isSignedIn()) {
			return 'Sign in with your browser to connect your PDF redaction account.';
		}
		const email = this.plugin.settings.accountEmail;
		return `Signed in${email ? ` as ${email}` : ''}. Documents use your PDF redaction plan and limits.`;
	}

	private renderAccountButtons(setting: Setting): void {
		const login = this.plugin.login;
		if (login.isPending()) {
			setting.addButton((button) =>
				button.setButtonText('Cancel').onClick(() => login.cancel()),
			);
			return;
		}

		const signedIn = login.isSignedIn();
		setting.addButton((button) => {
			button
				.setButtonText(signedIn ? 'Switch account' : 'Sign in with browser')
				.onClick(() => void login.start());
			if (!signedIn) button.setCta();
		});
		if (signedIn) {
			setting.addButton((button) =>
				button.setButtonText('Sign out').onClick(() => login.signOut()),
			);
		}
	}
}
