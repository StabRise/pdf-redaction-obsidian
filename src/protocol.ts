/**
 * postMessage protocol for the PDF Redaction embeddable widget iframe.
 * Mirrors frontend/packages/widget-react/src/protocol.ts in the main
 * pdf-redaction repo — keep the string literals identical if that ever
 * changes.
 */

export const WIDGET_MESSAGE = {
	READY: 'pdf-redaction:widget:ready',
	INIT: 'pdf-redaction:widget:init',
	LOAD_FILE: 'pdf-redaction:widget:load-file',
	RESIZE: 'pdf-redaction:widget:resize',
	REDACTION_COMPLETE: 'pdf-redaction:widget:redaction-complete',
	ERROR: 'pdf-redaction:widget:error',
} as const;

export type WidgetMode = 'full' | 'auto';

export function buildEmbedUrl({
	baseUrl,
	apiKey,
	mode,
	locale = 'en',
}: {
	baseUrl: string;
	apiKey: string;
	mode?: WidgetMode;
	locale?: string;
}): string {
	const url = new URL(`/${locale}/widget/embed/`, baseUrl);
	url.searchParams.set('key', apiKey);
	if (mode) {
		url.searchParams.set('mode', mode);
	}
	// Tags PostHog events on the embed page as coming from this plugin
	// rather than a generic website embed — see
	// apps/web/components/AppLoggerProvider.tsx in the main pdf-redaction repo.
	url.searchParams.set('platform', 'obsidian');
	return url.toString();
}
