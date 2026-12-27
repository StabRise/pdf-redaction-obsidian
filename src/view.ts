import { ItemView, Notice, TFile, ViewStateResult, WorkspaceLeaf } from 'obsidian';
import PdfRedactionPlugin from './main';
import { EMBED_MESSAGE, buildEmbedUrl } from './protocol';

export const PDF_REDACTION_VIEW_TYPE = 'pdf-redaction-widget-view';

interface PdfRedactionViewState {
	filePath?: string;
}

export class PdfRedactionView extends ItemView {
	plugin: PdfRedactionPlugin;
	private iframeEl: HTMLIFrameElement | null = null;
	private embedOrigin: string | null = null;
	private file: TFile | null = null;
	private ready = false;

	private handleMessage = (event: MessageEvent) => {
		if (!this.embedOrigin || event.origin !== this.embedOrigin) return;
		if (event.source !== this.iframeEl?.contentWindow) return;

		const data = event.data as {
			type?: string;
			height?: number;
			fileName?: string;
			data?: ArrayBuffer;
			message?: string;
			locale?: string;
		};
		if (!data || typeof data.type !== 'string') return;

		switch (data.type) {
			case EMBED_MESSAGE.READY:
				void this.handleReady(data.locale);
				break;
			case EMBED_MESSAGE.TOKEN_REQUEST:
				void this.plugin.login.getAccessToken(true).then((token) => {
					if (token) this.sendToken(token);
				});
				break;
			case EMBED_MESSAGE.LOGIN_REQUEST:
				void this.plugin.login.start();
				break;
			case EMBED_MESSAGE.REDACTION_COMPLETE:
				if (data.data instanceof ArrayBuffer) {
					void this.saveRedactedFile(data.fileName ?? 'redacted.pdf', data.data);
				} else {
					new Notice(`PDF Redaction: redacted "${data.fileName ?? 'file'}" downloaded.`);
				}
				break;
			case EMBED_MESSAGE.ERROR:
				new Notice(`PDF Redaction error: ${data.message ?? 'unknown error'}`);
				break;
		}
	};

	constructor(leaf: WorkspaceLeaf, plugin: PdfRedactionPlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return PDF_REDACTION_VIEW_TYPE;
	}

	getDisplayText(): string {
		return this.file ? `PDF redaction: ${this.file.basename}` : 'PDF redaction';
	}

	getIcon(): string {
		return 'eye-off';
	}

	getState(): Record<string, unknown> {
		return { filePath: this.file?.path };
	}

	async setState(state: PdfRedactionViewState, result: ViewStateResult): Promise<void> {
		const filePath = state?.filePath;
		if (filePath) {
			const abstractFile = this.app.vault.getAbstractFileByPath(filePath);
			if (abstractFile instanceof TFile) {
				this.file = abstractFile;
				if (this.ready) {
					await this.sendFile(this.file);
				}
			}
		}
		await super.setState(state, result);
	}

	/** The embed loaded (also after its own language switch reloaded it). */
	private async handleReady(embedLocale?: string): Promise<void> {
		if (embedLocale && embedLocale !== this.plugin.settings.locale) {
			// Language was switched inside the embed: adopt it in the settings.
			await this.plugin.setLocale(embedLocale, this);
		}
		const accessToken = await this.plugin.login.getAccessToken();
		this.iframeEl?.contentWindow?.postMessage(
			{
				type: EMBED_MESSAGE.INIT,
				mode: this.plugin.settings.mode,
				accessToken: accessToken ?? undefined,
			},
			this.embedOrigin ?? '',
		);
		this.ready = true;
		if (this.file) {
			void this.sendFile(this.file);
		}
	}

	sendToken(accessToken: string): void {
		if (!this.ready || !this.embedOrigin) return;
		this.iframeEl?.contentWindow?.postMessage(
			{ type: EMBED_MESSAGE.TOKEN, accessToken },
			this.embedOrigin,
		);
	}

	/** Re-create the iframe, e.g. after sign-in or a language change. */
	reload(): void {
		this.ready = false;
		this.mountEmbed();
	}

	private async sendFile(file: TFile): Promise<void> {
		if (!this.iframeEl?.contentWindow || !this.embedOrigin) return;
		const data = await this.app.vault.readBinary(file);
		this.iframeEl.contentWindow.postMessage(
			{ type: EMBED_MESSAGE.LOAD_FILE, fileName: file.name, data },
			this.embedOrigin,
			[data],
		);
	}

	private async saveRedactedFile(fileName: string, data: ArrayBuffer): Promise<void> {
		const folder = this.file?.parent?.path ?? '';
		const basePath = folder ? `${folder}/${fileName}` : fileName;
		const path = await this.getAvailablePath(basePath);

		try {
			await this.app.vault.createBinary(path, data);
			new Notice(`PDF Redaction: saved "${path}" to your vault.`);
		} catch (error) {
			console.error('PDF Redaction: failed to save redacted file', error);
			new Notice('PDF redaction: failed to save the redacted file — see console for details.');
		}
	}

	private async getAvailablePath(path: string): Promise<string> {
		if (!this.app.vault.getAbstractFileByPath(path)) return path;

		const dotIndex = path.lastIndexOf('.');
		const base = dotIndex === -1 ? path : path.slice(0, dotIndex);
		const ext = dotIndex === -1 ? '' : path.slice(dotIndex);

		let suffix = 1;
		let candidate = `${base} (${suffix})${ext}`;
		while (this.app.vault.getAbstractFileByPath(candidate)) {
			suffix += 1;
			candidate = `${base} (${suffix})${ext}`;
		}
		return candidate;
	}

	async onOpen(): Promise<void> {
		this.contentEl.addClass('pdf-redaction-view');
		window.addEventListener('message', this.handleMessage);
		this.mountEmbed();
	}

	private mountEmbed(): void {
		const container = this.contentEl;
		container.empty();
		this.iframeEl = null;

		const { baseUrl, locale } = this.plugin.settings;
		let embedUrl: string;
		try {
			embedUrl = buildEmbedUrl(baseUrl, locale);
			this.embedOrigin = new URL(baseUrl).origin;
		} catch {
			container.createDiv({
				cls: 'pdf-redaction-view-error',
				text: 'Invalid base URL in plugin settings.',
			});
			return;
		}

		const iframe = container.createEl('iframe', {
			cls: 'pdf-redaction-view-iframe',
		});
		iframe.src = embedUrl;
		iframe.title = 'PDF redaction';
		iframe.setAttribute(
			'sandbox',
			'allow-scripts allow-same-origin allow-downloads allow-forms allow-popups',
		);
		iframe.setAttribute('allow', 'clipboard-write');
		this.iframeEl = iframe;
	}

	async onClose(): Promise<void> {
		window.removeEventListener('message', this.handleMessage);
		this.iframeEl = null;
		this.ready = false;
		this.contentEl.empty();
	}
}
