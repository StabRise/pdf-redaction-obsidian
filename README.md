<p align="center">
  <img src="https://pdf-redaction.com/images/pdf-redaction-logo.svg" alt="PDF Redaction" width="345" height="84">
</p>

# PDF Redaction for Obsidian

Redact PDFs from inside Obsidian using the [PDF Redaction](https://pdf-redaction.com) hosted widget — AI-detected PII, manual review, and redaction happen on pdf-redaction.com; this plugin just hosts that UI in a workspace tab.

![PDF Redaction widget open inside an Obsidian workspace tab](screenshots/obsidian-pdf-redaction.png)

## Status

Early prototype. Current behavior:

- Adds a ribbon icon and command ("Open view") that opens an empty "PDF redaction" tab.
- Adds a command ("Redact active PDF", enabled when the active file is a `.pdf`) and a file-menu entry ("Redact with PDF redaction" on right-click) that open the tab pre-loaded with a specific vault file.
- The tab embeds `https://<base url>/<locale>/widget/embed/?key=...` in an iframe (the same embed used by the [`widget.js`](https://pdf-redaction.com/widget.js) loader and `@stabrise/redaction-widget-react`), and implements the widget's `postMessage` handshake (`ready` / `init` / `load-file` / `resize` / `redaction-complete` / `error`).
- **Vault integration**: when opened with a vault file, the plugin reads it with `app.vault.readBinary` and hands the bytes to the widget via `LOAD_FILE` — no manual upload inside the iframe. When redaction finishes, the widget returns the redacted PDF bytes on `REDACTION_COMPLETE` (instead of triggering a browser download) and the plugin writes them back into the vault next to the source file as `redacted-<name>.pdf` (auto-numbered if that name is taken).
- Opening the tab without a file (ribbon icon / "Open view") still falls back to the widget's own upload dialog and browser-download flow, same as using the widget on any other website.

## Settings

- **API key** — a widget-enabled API key from your PDF Redaction account (Account -> API keys).
- **Base URL** — defaults to `https://pdf-redaction.com`.
- **Mode** — `full` (manual PII review before redacting) or `auto` (one-click redact + download).
- **Locale** — UI language for the embedded widget (`en`, `de`, `pl`, `es`).

## Protocol

Vault integration relies on two additions to the widget embed protocol (`frontend/packages/widget-react/src/protocol.ts` in the main `pdf-redaction` repo — see `src/protocol.ts` here, kept in sync by hand):

1. `LOAD_FILE` (parent -> iframe): carries the source PDF bytes, so the embed page skips its own upload dialog.
2. `REDACTION_COMPLETE.data` (iframe -> parent): the redacted PDF bytes, sent instead of triggering a browser download whenever the source file arrived via `LOAD_FILE`.

## Development

```bash
npm i
npm run dev    # watch mode, rebuilds main.js
npm run build  # typecheck + production bundle
npm run lint
```

## Manual install

Copy `main.js`, `styles.css`, `manifest.json` into `VaultFolder/.obsidian/plugins/pdf-redaction/`, then enable the plugin in Obsidian settings. Desktop only (`isDesktopOnly: true`).

## Security note

This plugin open your pdf locally and did not sent it to the server. It runs OCR, object detection locally, and for PII detection can use two approach. Process locally or call PII detection model by the api.
