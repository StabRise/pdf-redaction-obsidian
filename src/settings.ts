import { App, PluginSettingTab, Setting } from 'obsidian';
import PdfRedactionPlugin from './main';
import { WidgetMode } from './protocol';

export interface PdfRedactionSettings {
	apiKey: string;
	baseUrl: string;
	mode: WidgetMode;
	locale: string;
}

export const DEFAULT_SETTINGS: PdfRedactionSettings = {
	apiKey: '',
	baseUrl: 'https://pdf-redaction.com',
	mode: 'full',
	locale: 'en',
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

		new Setting(containerEl)
			.setName('API key')
			.setDesc(
				'Widget-enabled API key from your PDF Redaction account (Account -> API keys).',
			)
			.addText((text) => {
				text.inputEl.type = 'password';
				text
					.setPlaceholder('pk_live_...')
					.setValue(this.plugin.settings.apiKey)
					.onChange(async (value) => {
						this.plugin.settings.apiKey = value.trim();
						await this.plugin.saveSettings();
					});
			});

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
						this.plugin.settings.mode = value as WidgetMode;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName('Locale')
			.setDesc('Language for the widget UI (e.g. en, de, pl, es).')
			.addText((text) =>
				text
					.setPlaceholder(DEFAULT_SETTINGS.locale)
					.setValue(this.plugin.settings.locale)
					.onChange(async (value) => {
						this.plugin.settings.locale =
							value.trim() || DEFAULT_SETTINGS.locale;
						await this.plugin.saveSettings();
					}),
			);
	}
}
