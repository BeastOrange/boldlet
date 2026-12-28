**English** / [简体中文](README.zh-CN.md)

![boldlet in Chrome. The same sentence appears in plain text, then with phrases, whole words and word starts emphasized.](docs/styles-en-US.png)

**boldlet** is a Chrome extension for reading English. Emphasize phrases, whole words or word starts on the page. Open the reader to adjust the type or practise recalling a phrase in context. Everything runs on your device.

[Download boldlet 0.7.0](https://github.com/BeastOrange/boldlet/releases/download/v0.7.0/boldlet-0.7.0.zip) / [Try the offline demo](https://github.com/BeastOrange/boldlet/archive/refs/heads/gh-pages.zip) / [Research notes](docs/research.md)

## Install in Chrome

1. Unzip **boldlet-0.7.0.zip** into a folder you intend to keep. If you cloned the repository, use [`extension/`](extension/) directly.
2. Open `chrome://extensions`, turn on **Developer mode** and choose **Load unpacked**. Select the folder that contains `manifest.json`. [View the Chrome controls](extension/guide/install-en-US.png).
3. Select **Try a sample** in the first-run guide. The sample opens with **Appearance** in view. Open any English article to try it on the web. Refresh tabs that were open during installation.

To update, put the new files in the same folder, click **Reload** on the extensions page and refresh your article. To try the demo without installing, unzip the separate demo download and open `index.html`.

## Use boldlet on a page

| Action | How |
| --- | --- |
| Open settings | Click the toolbar icon or the [floating **b**](extension/guide/launcher.png) at the edge of the page. |
| Apply saved settings to this page | Press **Option+R** on Mac or **Alt+R** on Windows to apply your style, weight, contrast and speech settings without opening a panel. |
| Move or hide the button | Hover over the **b** to bring it into view. Drag it to either edge or select **×** to [choose when to hide it](docs/hide-en-US.png). |

The button appears by default on regular web pages, even when automatic formatting is off. Half of the circle and letter sit beyond the edge until you hover or focus the button. Only English text receives reading cues.

**Hide on this page** lasts until you reload. **Hide for this session** covers all tabs until Chrome restarts. **Hide on all pages** stays in effect across restarts. To bring it back sooner, open the toolbar and turn on **Floating button**. Hiding the button leaves your reading settings active.

**Auto-apply** is on by default. If it is off or you have paused the site, the shortcut works for the current document only. Use **Restore original** to undo it. Reloading also restores the saved pause. If the shortcut is already in use, assign a different one at `chrome://extensions/shortcuts`.

## Find your reading style

Start with **Phrases** at **Balanced** weight. If a whole phrase draws too much attention, try **Words**. For a cue inside a word, try **Word starts**. The weight setting changes the strength of the marks without picking new words.

**Contrast** changes how much the bold text stands out. Drag the slider in the toolbar or the reader to preview the change on open pages. The default is **80%**. Updating keeps any contrast value you saved. Move left for a softer distinction or right for a stronger one. At 0% the weight alone distinguishes the words. The setting is shared by the extension and saved locally. The demo has its own slider.

- **Show original** changes the [toolbar preview](extension/guide/action-en-US.png). **Pause here** stops automatic formatting on the current hostname.
- **Getting started → Reader → Compare styles** pairs four short passages with four styles. Choose **Comfortable**, **Neutral** or **Tiring** after each one. See the same sentence in all four styles alongside your impressions, then choose one to apply.
- **Open reader → Appearance** lets you set the typeface, size, line height, letter spacing, word spacing and background. Turn off emphasis to keep the layout alone.
- To practise a word or phrase, select up to five words in the reader, choose **Hide in article** and recall the missing text. **Reveal** shows matching occurrences. **Done** clears the exercise.

### Listen for word boundaries

**Connected speech** is off by default. Turn it on in the [toolbar](extension/guide/action-en-US.png) or under **Appearance** in the reader. Hover over a short blue line to see how the sounds on either side of the space can join.

- In `support to`, try holding the two /t/ sounds together and releasing once.
- In `last night`, listen for a speaker who leaves out the /t/ in fast speech.

The lines extend from the left and retract from the right. With reduced motion on, they appear and disappear immediately. Existing emphasis stays in place as the dictionary loads. The reader can also show these cues with emphasis turned off. The spelling and copied text stay intact. As you read, boldlet uses a local US English pronunciation dictionary to compare adjacent words, including new text that loads as you scroll. Accent, emphasis and pauses can change how a phrase sounds. [How the cues work](docs/research.md#connected-speech).

### Language and appearance

Use **中文 / EN** to change the interface language. The article stays in English. Choose the sun for light, the moon for dark or the monitor to follow your system. New installations follow the system by default.

Choose white or [ivory](extension/guide/reader-cream-en-US.png) under **Background** to set the light theme. Switching back from dark restores your choice. The night background is Eigengrau (`#16161D`). This theme covers every boldlet screen. Websites keep their own backgrounds. On ordinary pages, boldlet adjusts neutral English text on solid backgrounds and preserves links, colored text and uncertain surfaces such as photos.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="extension/guide/reader-night-en-US.png">
  <img src="extension/guide/reader-en-US.png" alt="An English story in the reader beside the appearance controls.">
</picture>

## Scope and privacy

boldlet works on English text in the main document of ordinary HTTP and HTTPS pages in desktop Chromium browsers. It skips forms, editable text, code and navigation. Language detection and phrase boundaries can be wrong, particularly on mixed-language pages or text split across links. The reader extracts text from articles. Browser pages, built-in PDF viewers, images and frames are outside its scope.

Chrome grants access to matching pages so boldlet can format existing and newly added text. Only settings and paused hostnames are saved in local extension storage. The separate demo remembers its own language, theme and contrast locally. Article text, selections and reading impressions stay in memory. No account, analytics or remote model is involved. The only [web-accessible file](https://developer.chrome.com/docs/extensions/reference/manifest/web-accessible-resources) is a generic pronunciation index with a session-specific address. It contains no user data.

Performance varies by reader and text. A short comparison helps you pick a layout. It cannot show a lasting gain in speed, understanding or recall. See the [evidence and design decisions](docs/research.md) or [run the checks](docs/development.md).

## License

Original project files use [MIT + NO CLAUDE (MITNC-1.0)](LICENSE). Section 2 excludes Anthropic and other defined parties. The terms differ from standard MIT and fall outside the [Open Source Definition](https://opensource.org/osd). Bundled dependencies and fonts retain their [own licenses](extension/vendor/NOTICE.txt).
