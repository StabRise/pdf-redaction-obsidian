<p align="center">
  <a href="https://pdf-redaction.com"><img src="https://raw.githubusercontent.com/StabRise/pdf-redaction-obsidian/HEAD/screenshots/logo.svg" alt="PDF Redaction" width="333" height="84"></a>
</p>

# PDF Redaction for Obsidian

[![Obsidian Community plugin](https://img.shields.io/badge/Obsidian-Community%20plugin-7C3AED?logo=obsidian&logoColor=white)](https://community.obsidian.md/plugins/pdf-redaction)

Find and permanently remove personal data from the PDFs in your vault, without leaving Obsidian. AI highlights names, addresses, phone numbers, emails, account numbers and faces. You review the matches, and the redacted copy is saved next to the original.

[Website](https://pdf-redaction.com) · [Documentation](https://pdf-redaction.com/docs/integrations/obsidian/) · [Pricing](https://pdf-redaction.com/pricing/) · [Support](https://pdf-redaction.com/support/) · [Report a bug](https://github.com/StabRise/pdf-redaction-obsidian/issues)

![The PDF Redaction plugin in Obsidian: the file menu with Redact with PDF redaction selected, and the editor tab with detected emails, URLs and other personal data highlighted, the list of types to redact and the pages used](screenshots/obsidian-pdf-redaction.png)

## Features

- **AI detection** of personal data in text, and of faces in images.
- **Permanent redaction.** Covered text is removed from the file, not just hidden behind a box.
- **Your own redactions.** Search for a word, name or number, or draw boxes by hand.
- **Scanned PDFs.** OCR in [100+ languages](https://pdf-redaction.com/docs/ocr-languages/).
- **Saved to your vault** as `redacted-<name>.pdf`. The original is not changed.
- **Two modes.** Full lets you review every match. Auto redacts everything it detects, with no review.
- **Four languages.** English, German, Spanish and Polish.

## Install

Open [PDF Redaction in the Obsidian Community directory](https://community.obsidian.md/plugins/pdf-redaction) and select **Add to Obsidian**, or search for "PDF Redaction" in **Settings → Community plugins → Browse**. The plugin works on desktop only.

To install it by hand, copy `main.js`, `styles.css` and `manifest.json` from the [latest release](https://github.com/StabRise/pdf-redaction-obsidian/releases/latest) into `VaultFolder/.obsidian/plugins/pdf-redaction/`, then enable the plugin in **Settings → Community plugins**.

## Use

1. Open **Settings → PDF Redaction**, select **Sign in with browser** and authorize Obsidian.
2. Right-click a PDF in the file explorer and choose **Redact with PDF redaction**, or run the **Redact active PDF** command.
3. Review the highlighted data, then save. The redacted copy appears next to the original.

To start without a file, use the ribbon icon or the **Open view** command. A PDF you upload there is downloaded, not saved to your vault.

## Settings

- **Account**: sign in, switch account or sign out.
- **Mode**: Full (you review) or Auto (no review).
- **Language**: language of the editor.
- **Base URL**: the PDF Redaction site to use. Defaults to `https://pdf-redaction.com`.

## Account, privacy and network use

- **Account required.** You need a free [PDF Redaction](https://pdf-redaction.com) account.
- **Optional payment.** The free plan covers 100 pages a month, up to 25 pages per document. [Paid plans and page packs](https://pdf-redaction.com/pricing/) cover more.
- **Network use.** The plugin loads the editor from `pdf-redaction.com` and uses `backend.pdf-redaction.com` to sign you in, detect personal data and count pages.
- **What is sent.** Your PDF is opened, read with OCR and redacted on your device. By default, AI detection sends the page text, not the file, to our API, which does not keep it. Switch to Local mode in the editor settings to run detection on your device.
- **Vault access.** The plugin reads only the PDF you choose to redact, and saves the redacted copy next to it.
- **Sign-in data.** The refresh token is kept in Obsidian's secret storage, not in the plugin's data file. On Obsidian older than 1.11.4 it is kept in memory only, so you sign in again after a restart.

## Development

```bash
npm i
npm run dev    # watch mode, rebuilds main.js
npm run build  # typecheck + production bundle
npm run lint
```

## License

The plugin is open source under the [MIT license](LICENSE). The hosted editor and detection service are closed source.
