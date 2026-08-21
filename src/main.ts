import { Plugin, TFile, WorkspaceLeaf } from 'obsidian';
import {
	DEFAULT_SETTINGS,
	PdfRedactionSettings,
	PdfRedactionSettingTab,
} from './settings';
import { PDF_REDACTION_VIEW_TYPE, PdfRedactionView } from './view';

export default class PdfRedactionPlugin extends Plugin {
	settings!: PdfRedactionSettings;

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
		this.settings = Object.assign(
			{},
			DEFAULT_SETTINGS,
			(await this.loadData()) as Partial<PdfRedactionSettings>,
		);
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
