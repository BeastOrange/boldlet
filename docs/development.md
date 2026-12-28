[English README](../README.md) / [中文说明](../README.zh-CN.md)

# Working on boldlet

Load [`extension/`](../extension/) directly in Chrome. The runtime has no npm dependency at install time. The checked-in vendor files keep the reader, guide and comparison usable offline.

For development, use Node.js 22 or newer, npm, Python 3.9 or newer and a compatible Chrome for Testing binary.

```sh
npm ci --ignore-scripts
npm run vendor
npm test
npm run measure
npx playwright install chromium
BOLDLET_FRESH=1 npm run test:browser
BOLDLET_FRESH=1 BOLDLET_LOCALE=zh-CN npm run test:browser
npm run test:site
npm run package
```

If Chrome for Testing is already installed, set `CHROMIUM_PATH` to its executable and skip the browser download. `BOLDLET_DIR` selects an unpacked build. `BOLDLET_FRESH=1` starts with a new test profile and checks the first-install guide. The browser suite uses test fixtures and isolated profiles under `output/playwright/`. It exercises the actual toolbar popup, page script, reader, comfort comparison and recall controls. Screenshots use synthetic hostnames.

## Structure

| File | Responsibility |
| --- | --- |
| [`language.js`](../extension/language.js) | Respect language tags and check individual sentences before tagging English. |
| [`emphasis.js`](../extension/emphasis.js) | Map English grammar or spelling hints to ordered UTF-16 offsets in the original text. |
| [`core.js`](../extension/core.js) | Validate global settings and paint ranges using the existing letter outlines. |
| [`reader.js`](../extension/reader.js) | Observe page changes in batches, preserve text-node references and reverse the page edits. |
| [`article.js`](../extension/article.js) and [`view.js`](../extension/view.js) | Extract a text-only article on demand, then render it in a separate extension tab. |
| [`type.js`](../extension/type.js) and [`recall.js`](../extension/recall.js) | Share typography controls and temporary highlights with the demo. |
| [`display.js`](../extension/display.js) | Resolve language, light paper and system appearance. Synchronize boldlet pages and honor reduced motion. |
| [`compare.js`](../extension/compare.js) | Shuffle four styles and passages independently, keep comfort choices in the tab and show one sentence in all four styles. |

Global controls use `enabled`, `mode` and `strength`. Pauses use `paused:<hostname>`. Existing `enabled` and pause values survive updates. The retired percentage and short-word settings are ignored. The reader starts from toolbar settings and keeps its own `readerPrefs` after customization. Applying a comparison result updates the global style and reader style, preserving local host pauses.

`displayPrefs` stores interface language, theme and the last light background in `chrome.storage.local`. The previous `readerPrefs.paper` setting is used only if the new record is absent. The stand-alone demo has separate `boldlet.display` local storage and carries these three choices in its internal links, so navigation still works with storage disabled. The theme runs only on boldlet pages.

## Rebuild and verify

- `npm run vendor` copies the project license and regenerates the local tagger, spelling patterns, article extractor, typeface, Radix tokens and third-party notices from the locked packages. Review any change to `extension/vendor/` before committing.
- `npm run icons` typesets the wordmark in the bundled Newsreader font. The small square toolbar icons use the full seven letters.
- `npm run site` writes a stand-alone folder to `dist/site/`. Open `index.html` directly, including on a machine without Node. The demo ships the built-in stories and their precomputed ranges. It has no extension permissions.
- `npm run test:site` rebuilds the site and checks a simulated HTTPS deployment under a subdirectory. To check direct disk access as well, run `SITE_URL="file://$PWD/dist/site/index.html" npm run test:site` in a path without spaces.
- For an ordinary HTTP test page, start `python3 -m http.server 8080 --bind 127.0.0.1` from the repository root and open [the comparison fixture](http://127.0.0.1:8080/demo/). The first passage is deliberately excluded from formatting.
- `npm run package` writes `dist/boldlet-<version>.zip` from a runtime allowlist with stable timestamps. Unzip into a fresh folder and rerun the browser suite with `BOLDLET_DIR` set to it.

After changing controls, inspect both locale captures in white, ivory and dark. Chrome’s own installation toolbar has light and dark variants. To capture the dark toolbar, repeat `BOLDLET_DARK_INSTALL=1 BOLDLET_FRESH=1 node --test --test-name-pattern='loads the unpacked extension' tests/browser.spec.js` with each `BOLDLET_LOCALE`. Copy the matching `action-`, `reader-` and `install-` PNGs to [`extension/guide/`](../extension/guide/) using the filenames listed in [the site build](../scripts/site.mjs). The `styles-` PNGs and `reading.png` belong in this directory. Rebuild and retest the site and ZIP after replacing screenshots.

The `gh-pages` branch holds only the generated site. Repository visibility and hosting are separate decisions. A branch alone does not create a hosted site.
