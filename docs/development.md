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
| [`speech.js`](../extension/speech.js) and [`speech-data.mjs`](../scripts/speech-data.mjs) | Match word-edge sounds and map them to letters. Build the local index from CMUdict. |
| [`core.js`](../extension/core.js) | Validate global settings and combine ink and blue cues without changing the article text. |
| [`contrast.js`](../extension/contrast.js) and [`page-ink.js`](../extension/page-ink.js) | Bound the tone range for each solid surface and repaint the existing spans when the slider or website theme changes. |
| [`reader.js`](../extension/reader.js) | Observe page changes in batches, preserve text-node references and reverse the page edits. |
| [`worker.js`](../extension/worker.js), [`commands.js`](../extension/commands.js) and [`launcher.js`](../extension/launcher.js) | Share button visibility across tabs, dispatch the shortcut to one document and open settings from a movable shadow DOM control. |
| [`article.js`](../extension/article.js) and [`view.js`](../extension/view.js) | Extract a text-only article on demand, then render it in a separate extension tab. |
| [`type.js`](../extension/type.js) and [`recall.js`](../extension/recall.js) | Share typography controls and temporary highlights with the demo. |
| [`display.js`](../extension/display.js) | Resolve language, light paper and system appearance. Synchronize boldlet pages and honor reduced motion. |
| [`compare.js`](../extension/compare.js) | Shuffle four styles and passages independently, keep comfort choices in the tab and show one sentence in all four styles. |

Global controls use `enabled`, `mode`, `strength`, `contrast`, `linking` and `showLauncher`. Connected speech starts off and the reader shares the toolbar’s `linking` and `contrast` values. Pauses use `paused:<hostname>`. Existing `enabled` and pause values survive updates. The retired percentage and short-word settings are ignored. The reader starts from toolbar settings and keeps its own `readerPrefs` after customization. Applying a comparison result updates the global style and reader style, preserving local host pauses.

The `contrast` integer in `chrome.storage.local` ranges from 0 (weight alone) to 100 (maximum separation). The default and reset value is 80. Explicit saved values, including 0 and 50, survive an upgrade. On host pages, the reader samples computed colors in batches. It preserves links, colored text, mixed-language runs, complex backgrounds and system overrides for increased contrast. A slider change reuses each surface’s palette and writes only style attributes on extension spans. It leaves text nodes, stroke widths, speech marks and the document background in place.

The guide links to `reader.html?sample` with Appearance expanded. An article opened from a real tab starts with the panel closed. Both paths respect saved preferences. The static guide uses `#appearance` to expand the controls on a narrow screen.

When speech or emphasis mode changes, the page script keeps its observers, original text nodes, wrappers and palettes. A new revision cancels pending work. The reader waits for the pronunciation index and language checks, rechecks the text and ownership, then swaps in a prepared fragment. A paragraph with no affected marks keeps its existing nodes. Changing the weight only updates the stroke. Disabling formatting still restores the page. The browser test delays the first dictionary read while toggling the switch, editing the page and changing settings.

A press of **Option+R** or **Alt+R** reads the latest toolbar settings in the active document. Manual activation never writes a host pause or changes another tab. If automatic formatting is off, the override ends on a page reload, an explicit restore or a change to the pause or automatic setting. A repeated shortcut leaves the existing nodes intact.

The floating button is visible by default on eligible top-level HTTP(S) HTML documents. It is independent of language detection, pausing and automatic formatting. The 42 px circle and centered glyph slide together, leaving 21 px in view until hover or keyboard focus. It opens the toolbar settings through [Chrome's popup API](https://developer.chrome.com/docs/extensions/reference/api/action#method-openPopup). Older builds use a small settings window targeting the originating tab.

The button position and page dismissal live in the document until reload. A session dismissal sets a single `hideLauncher` flag in [Chrome session storage](https://developer.chrome.com/docs/extensions/reference/api/storage#property-session). Chrome clears this store on browser restart or when the extension is reloaded, disabled or updated. The worker broadcasts the visibility flag to open tabs. Hiding on all pages sets `showLauncher` to false in local extension storage. The toolbar can restore the button in each case. No URL list is needed.

The [Base UI Select](https://base-ui.com/react/components/select) widget is built from [font-select.jsx](../scripts/font-select.jsx). Only the demo and the extension reader load that bundle. The GitHub mark is embedded at build time from Octicons. Both work offline.

`displayPrefs` stores interface language, theme and the last light background in `chrome.storage.local`. The previous `readerPrefs.paper` setting is used only if the new record is absent. The stand-alone demo keeps its own `boldlet.display` preferences. The language in a page URL wins over saved preferences. File links carry the display choices. Hosted links carry nondefault settings so the demo can work even when storage is disabled. The theme runs only on boldlet pages.

On macOS with permission to post events, add `BOLDLET_NATIVE_KEYS=1` to the browser suite to send a real Option+R only to the test browser. This optional check needs Swift and Chrome for Testing. The default suite checks the registered shortcut and invokes its handler directly.

To exercise an unpacked upgrade, extract 0.3.0, 0.4.0, 0.5.0, 0.6.0 or 0.7.0 into its own directory, set `BOLDLET_FROM` to that directory and `BOLDLET_DIR` to the new build, then run `node tests/upgrade.mjs`. Four launches with the same profile and extension ID cover installation, update and two restarts. The test checks the new worker, shortcut, stored contrast, site pauses, connected speech, session dismissal and persistent dismissal. The 0.6.0 worker has its own entry point because a closed-browser update over the same directory can keep running a previous script.

## Check performance

The [Chrome fixture](../tests/performance.mjs) inserts 420 paragraphs in a local test page, changes weight, contrast (if supported) and mode, replaces the article with 200 paragraphs, then disables formatting. `BOLDLET_UNIQUE=1` varies the numbers in each sentence to exercise the parser instead of matching the same few cached strings. `BOLDLET_DENSE=1` packs the first article into 14 long paragraphs.

```sh
BOLDLET_UNIQUE=1 node tests/performance.mjs
BOLDLET_UNIQUE=1 BOLDLET_LINKS=1 node tests/performance.mjs
BOLDLET_UNIQUE=1 BOLDLET_TOGGLE=1 node tests/performance.mjs
BOLDLET_UNIQUE=1 BOLDLET_LINKS=1 BOLDLET_DENSE=1 node tests/performance.mjs
```

Use `BOLDLET_DIR` to select a build. `BOLDLET_LINKS=1` starts with hints enabled. `BOLDLET_TOGGLE=1` sets 80% contrast and switches speech on and off directly after the initial emphasis pass. Use it with hints initially off. Run one browser at a time. Compare several runs of the same fixture on the same machine.

Times include the browser and test automation through observation of the final DOM state. Frame gaps and tasks of at least 50 ms are reported separately. Mutation counts cover changes to children and text, excluding style attributes. These observations measure the extension on synthetic text. They cannot predict human reading speed.

### Switching connected speech in 0.7.0

The blue pen uses two CSS background transitions. Its left end stays fixed. The right end travels out or back over 220 ms with ease-out timing. A second click during retraction reverses the same transitions. A one-time visibility check skips offscreen paragraphs, then checks individual marks. A batch can animate up to 48 visible joins. A hidden tab or a preference for reduced motion skips both directions. No scroll listener, animation loop or per-frame measurement is required by the extension.

[Raw measurements](performance-0.7.0.csv) cover 30 fresh profiles with Chrome for Testing 151.0.7922.34 on macOS. Each row below is the median of five runs with the unpacked ZIP, rotating the order of the three configurations. Both builds used Phrases, Balanced and 80% contrast. Use `BOLDLET_UNIQUE=1 BOLDLET_TOGGLE=1` and optionally `BOLDLET_REDUCE=1` or `BOLDLET_DENSE=1`.

| 420 paragraphs | First pen motion (ms) | DOM ready (ms) | Frames missing emphasis | Largest frame gap (ms) | Child or text changes |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0.6.0 on | — | 84 | 9 | 10 | 1,680 |
| 0.7.0 on | 25 | 46 | 0 | 9 | 420 |
| 0.7.0 on, reduced motion | — | 37 | 0 | 9 | 420 |
| 0.6.0 off | — | 28 | 3 | 9 | 1,680 |
| 0.7.0 off | 19 | 254 | 0 | 9 | 420 |
| 0.7.0 off, reduced motion | — | 22 | 0 | 8 | 420 |

The first motion column measures the first `transitionrun` event in the article after the settings change begins. Enabling includes the first dictionary read. DOM readiness on activation measures when the last paragraph has its marks, which can happen while visible marks are still drawing. On deactivation it includes the 220 ms retraction before markup is removed. The frame probe continues for 270 ms after activation to cover the complete animation.

At each animation frame the test checks the first and last paragraphs. A frame counts once if either has lost all its emphasis marks. The 14-paragraph variant packs the same sentences into longer blocks. In that variant, 0.7.0 began drawing after 26 ms and retracting after 19 ms. The largest frame gap during activation across those five runs was 18 ms with motion and 9 ms with reduced motion.

All 20 runs of 0.7.0 across both layouts and motion settings had zero missing-emphasis frames, zero observed layout shift and no task of 50 ms or more during either switch. Sampling two positions on a synthetic page cannot rule out every rendering issue on real sites.

### 0.6.0 compared with 0.5.0

The table shows median elapsed time in milliseconds across five fresh profiles per column. Tests used the unpacked releases on macOS with Chrome for Testing 161.0.8219.4. Runs alternated which version went first. One short paragraph warmed the reader before each 420-paragraph insertion with `BOLDLET_UNIQUE=1`. “On” and “off” refer to connected speech. [Raw measurements](performance-0.6.0.csv)

| Operation | 0.5.0 off | 0.6.0 off | 0.5.0 on | 0.6.0 on |
| --- | ---: | ---: | ---: | ---: |
| Insert 420 paragraphs | 109 | 115 | 123 | 130 |
| Balanced to Strong | 4 | 5 | 14 | 17 |
| Contrast from 50% to 100% | — | 4 | — | 6 |
| Phrases to Words | 20 | 22 | 34 | 35 |
| Replace with 200 paragraphs | 17 | 18 | 20 | 21 |
| Restore original | 2 | 3 | 3 | 3 |

In this fixture, inserting the article took 6–7 ms longer with 0.6.0. A single contrast change took 4–6 ms in the ten 0.6.0 runs. None of the contrast changes added, removed or rewrote text nodes. No observed task reached 50 ms during the timed operations. These measurements exclude browser startup, the first dictionary load and reader UI.

### 0.5.0 compared with 0.4.0

These are elapsed times in milliseconds for the same local fixture, with and without **Connected speech**. Each cell is the median of five runs in fresh Chrome for Testing 161.0.8219.4 profiles on macOS. Both versions came from the unpacked ZIPs. The paired runs alternated which version went first. Each test warmed the reader with one English paragraph before inserting 420 paragraphs with `BOLDLET_UNIQUE=1`. [Raw measurements](performance-0.5.0.csv)

| Operation | 0.4.0 off | 0.5.0 off | 0.4.0 on | 0.5.0 on |
| --- | ---: | ---: | ---: | ---: |
| Insert 420 paragraphs | 107 | 106 | 126 | 126 |
| Balanced to Strong | 3 | 3 | 14 | 14 |
| Phrases to Words | 21 | 21 | 33 | 34 |
| Replace with 200 paragraphs | 18 | 19 | 20 | 20 |
| Restore original | 2 | 2 | 3 | 3 |

These results are similar across builds. No observed task reached 50 ms during the timed operations. Changing weight did not add, remove or rewrite any text nodes. The fixture excludes browser startup, initial dictionary loading and the optional reader UI.

### 0.4.0 reference run

Each configuration ran five times in a fresh Chrome for Testing 161.0.8219.4 profile on macOS. Runs alternated between the unpacked release ZIPs with `BOLDLET_UNIQUE=1`. The table shows medians in milliseconds. [View the measurements](performance-0.4.0.csv). A short paragraph initialized the extension before timing the 420-paragraph insertion. With hints already on, this also warmed the pronunciation index.

| Operation | 0.3.0 | 0.4.0 hints off | 0.4.0 hints on |
| --- | ---: | ---: | ---: |
| Insert 420 paragraphs | 236 | 107 | 121 |
| Balanced to Strong | 244 | 4 | 14 |
| Phrases to Words | 234 | 22 | 34 |
| Replace with 200 paragraphs | 100 | 19 | 20 |

The 0.4.0 hints-off run included a separate on/off cycle after the change to Words and before replacement. Enabling hints for the first time took 50 ms and switching them off took 20 ms. The weight change caused 1,680 child or text mutations in 0.3.0 and zero in both 0.4.0 configurations. The observer recorded no tasks of at least 50 ms during these runs. Total elapsed time can span several frames.

Three more runs with both `BOLDLET_DENSE=1` and `BOLDLET_LINKS=1` gave a median of 122 ms for the 14 dense paragraphs. The largest observed frame gap during the dense insertion was 23 ms.

The content script reads `vendor/sounds.json` directly with credentials omitted and no referrer. This generic pronunciation index is the only [web-accessible resource](https://developer.chrome.com/docs/extensions/reference/manifest/web-accessible-resources). A script on a matching site could read it if it knows the session-specific URL. It contains no article text, page addresses or user settings. It drops the dictionary on disable or pause. Each document caches up to 2,048 sentences of at most 512 UTF-16 code units in memory. The cache stores offsets for both phrase and word modes. Weight changes reuse the existing nodes. Parsing yields between batches of 12 nodes or about 4,096 code units and also between sentences inside large nodes.

## Rebuild and verify

- `npm run vendor` copies the project license and regenerates the local tagger, pronunciation index, spelling patterns, article extractor, typeface picker, font, Radix tokens and third-party notices from the locked packages. Review any change to `extension/vendor/` before committing.
- `npm run icons` typesets the wordmark in the bundled Newsreader font. The small square toolbar icons use the full seven letters.
- `npm run site` writes a stand-alone folder to `dist/site/`. Open `index.html` directly, including on a machine without Node. The stories have precomputed emphasis and speech ranges. The connected speech checker and card editor share the same local pronunciation index. They load it only when the reader asks for speech cues. The card editor analyzes custom text locally, even from a file URL.
- `npm run test:site` rebuilds the site and checks a simulated HTTPS deployment under a subdirectory. To check direct disk access as well, run `SITE_URL="file://$PWD/dist/site/index.html" npm run test:site` in a path without spaces.
- `node tests/cards.mjs` checks the built editor on disk and a simulated HTTPS origin. It exports all three PNG sizes and checks typography, optional speech cues, local preferences and the absence of requests containing the passage.
- For an ordinary HTTP test page, start `python3 -m http.server 8080 --bind 127.0.0.1` from the repository root and open [the comparison fixture](http://127.0.0.1:8080/demo/). The first passage is deliberately excluded from formatting.
- `npm run package` writes `dist/boldlet-<version>.zip` from a runtime allowlist with stable timestamps. Unzip into a fresh folder and rerun the browser suite with `BOLDLET_DIR` set to it.

Run `npm run capture:guide` after changing the controls. It uses isolated Chrome profiles and a local article to capture the actual popup, reader, launcher and installation screen at 2× resolution. Review both languages and all papers in `output/guide/`. The three `docked` images are inspection copies. Copy only the guide assets into the extension, then rebuild the site and ZIP.

```sh
cp output/guide/action*.png output/guide/excerpt*.png output/guide/launcher*.png output/guide/reader*.png output/guide/install*.png extension/guide/
npm test
npm run test:site
npm run package
```

The installation screenshots ship only in the static site. The browser suite in `output/playwright/` also produces diagnostic screenshots at its own device scale. Keep those separate from the 2× guide assets.

Run `npm run capture:docs` to render the README comparison and link previews with the bundled font, emphasis parser and pronunciation dictionary. Review the results in `output/docs/`. Copy `ferry-*.png` and `wordmark.png` into `docs/readme/`, and `share-*.png` into `web/`. The README uses white backgrounds in both GitHub themes, with a stacked comparison on small screens. The capture checks the four emphasis patterns on the comparison cards and the blue lines on the article and speech cards. All six link previews are 1280 × 640. The website build uses the reviewed files without a browser.

For the floating button menus in the English and Chinese guides, copy `scope-en-US.png` and `scope-zh-CN.png` from the browser output to `docs/hide-en-US.png` and `docs/hide-zh-CN.png`.

## Static site

The [page generator](../scripts/pages.mjs) writes the following files. Open either language directly. A first visit does not require an extension, a server or a machine with Node.

| Page | English | 简体中文 |
| --- | --- | --- |
| Reader demo | `index.html` | `zh.html` |
| Research behind the exercise | `index.html#research` | `zh.html#research` |
| Side-by-side reading samples | `compare.html#styles` | `compare-zh.html#styles` |
| Four passages and comfort ratings | `compare.html` | `compare-zh.html` |
| Connected speech checker | `connected-speech.html` | `connected-speech-zh.html` |
| Installation and shortcuts | `guide.html` | `guide-zh.html` |
| Privacy | `privacy.html` | `privacy-zh.html` |

The [opening exercise](../web/lesson.html) shows a phrase in context, removes the emphasis for a second reading and changes the sentence. It plays once. Readers can pause, replay or choose a step without changing the article below. With reduced motion or forced colors, readers choose each step manually. Keep the five study links in sync with both READMEs. The site tests check the links, playback, keyboard controls and the position of the phrase across steps.

Without scripts the demo includes both example sentences, the expandable research list and the opening passage. The comparison page has all four styles, and the checker has worked examples. A deep link to a style, such as `zh.html?style=starts#appearance`, has the same canonical address as the default demo. Use `?speech=1#appearance` to opt into the pronunciation sample. Practice text never belongs in a link.

`BOLDLET_SITE_URL` is the HTTPS directory used in canonical URLs, language alternates, social previews and `sitemap.xml`. The default is `https://beastorange.github.io/boldlet/`. If the destination changes, set this variable before building and testing. Internal links and resources stay relative so the same files work on disk.

```sh
BOLDLET_SITE_URL=https://example.org/reading/ npm run test:site
npm run site
```

The second command rebuilds with the default base in a shell without an exported override. [Discovery checks](../tests/discovery.mjs) cover every HTML file with scripts off and on, reciprocal language links, resource paths, the sitemap, responsive screenshots and the checker’s first dictionary load. Set `BOLDLET_OUTPUT` to isolate screenshots and test profiles. These are local checks. They cannot verify an HTTP deployment or search indexing.

Keep the Edge Add-ons link in `scripts/pages.mjs`, both READMEs and both user guides in sync. Link directly to the published listing without `data-local` so display preferences stay on the site. For Chrome, pin the verified release ZIP in `scripts/pages.mjs` and both READMEs. The source archive and the demo are separate from the extension.

The `gh-pages` branch holds only the generated site. Repository visibility and hosting are separate decisions. A branch alone does not create a hosted site.
