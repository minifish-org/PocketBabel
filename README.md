# PocketBabel

PocketBabel translates between English and Chinese in the browser. On-device translation is the default. You can download either direction separately, close the page, and translate offline in the same browser profile.

![PocketBabel translating English into Chinese](docs/pocketbabel-ui.png)

[Demo](https://pocketbabel.minifish.org/) · [Project scope](AGENTS.md) · [Contributing](CONTRIBUTING.md)

## Using the translator

1. Choose a source or target language, or use the swap button. Typing never changes the direction.
2. Type or paste text into the source field. **Translate** downloads the selected model on first use. To download in advance, open the gear and choose **On-device → Offline models**.
3. Check **Settings** for the app's offline status and the status of each direction. Wait for both the app and the direction you want before disconnecting.
4. Reopen the same site in the same browser profile. Select the downloaded direction and translate.

| Action | Shortcut |
| --- | --- |
| Translate the current text | Ctrl or ⌘ + Enter |
| Swap languages and completed text | Alt + S |
| Stop the current translation | Escape |

Open **Settings** with the gear in the top right to change the interface language, theme or translation engine. Only the selected engine’s settings appear. The interface initially follows the browser language. Editing the source clears the previous translation. Switching workspaces keeps the current drafts in the tab.

## Models and storage

| Direction | Model | Download |
| --- | --- | --- |
| English → Chinese | [Xenova/opus-mt-en-zh](https://huggingface.co/Xenova/opus-mt-en-zh) | ~119 MB |
| Chinese → English | [Xenova/opus-mt-zh-en](https://huggingface.co/Xenova/opus-mt-zh-en) | ~119 MB |

- [Transformers.js](https://github.com/huggingface/transformers.js) runs the INT8 models in a dedicated Web Worker. Switching models releases the previous runtime. Long passages are translated in sections with paragraph breaks preserved. Short phrases and proper names can still be mistranslated.
- Workbox precaches the static app, translation worker and WASM runtime. Model downloads use separate, direction-specific Cache Storage entries. Every model file has a [pinned revision, size and SHA-256 digest](src/lib/models.json). A successful inference must precede the verification receipt. The app checks saved bytes again after reload and before inference.
- **Resume** reuses complete, verified files. **Repair** replaces missing or damaged files. **Retry** can recheck a local model without network access. Use the trash button in **Settings → Offline models** to remove one direction. This leaves the app shell, other direction, API preferences and unrelated browser storage alone.
- Use HTTPS or localhost. The app requires Web Workers, WebAssembly, Web Crypto, Cache Storage and a service worker for offline reloads. Storage eviction, private browsing, clearing site data or changing profiles can remove offline access.

## Optional API and shadowing

On-device translation keeps the text in the browser. The download contacts Hugging Face for model files. No PocketBabel backend or account is required.

Select **Settings → Translation engine → API** to configure an OpenAI-compatible endpoint. In API mode the browser sends translation and speech requests directly to this endpoint. The endpoint must allow requests from the browser. API keys stay in the tab unless you opt into unencrypted browser storage. Previously saved API configurations remain accessible. On-device failures never trigger API translation.

In **Shadowing**, paste an English script and choose **Start shadowing** (Ctrl or ⌘ + Enter). The editor becomes a full-width list of sentences. Choose **Edit script** to return to the draft. From the translator, **Practice** opens the English text directly in practice mode.

Press play to hear a sentence. Select a word to look it up. These two actions use the configured API independently of the translation engine. Editing the script and starting practice send no request. On-device translation read-aloud uses an installed local voice when available.

## Development and verification

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Use the production preview for offline testing. The development server skips service worker installation.

```sh
npx playwright install chromium webkit
npm run verify:offline
BROWSER=webkit npm run verify:offline
```

Each verification uses a fresh browser context and downloads both real models. It checks offline reload and translation, missing assets, cancellation and resume, language switching, same-size file corruption, repair, isolated deletion and an incomplete app shell. Screenshots go to `output/playwright/`. Use `CHROME_CHANNEL=chrome` to test installed Chrome or `BROWSER_PATH` to select an existing browser executable.

## Cloudflare Pages

Deploy `dist/` as a static site at the domain root. Use `npm run build` with the framework preset set to **None**. The service worker and manifest are generated at build time. [Cache headers](public/_headers) keep hashed assets immutable and revalidate the entry page, manifest and service worker.

The Wrangler scripts `npm run pages:deploy` and `npm run pages:deploy:production` target the `pocketbabel` project. Check the target before deploying.

See [SECURITY.md](SECURITY.md) for private vulnerability reporting and [LICENSE](LICENSE) for the GNU AGPL v3 license.
