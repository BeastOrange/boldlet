<h1 align="center">
  <img src="docs/readme/wordmark.png" width="238" alt="boldlet">
</h1>

<p align="center">Learn English and practice reading faster with articles you enjoy.</p>

<p align="center">
  <a href="https://github.com/BeastOrange/boldlet/releases/download/v0.7.0/boldlet-0.7.0.zip"><strong>Download ZIP</strong></a> &nbsp;
  <a href="https://github.com/BeastOrange/boldlet/archive/refs/heads/gh-pages.zip">Try offline</a> &nbsp;
  <a href="docs/guide.md">Guide</a> &nbsp;
  <a href="README.zh-CN.md" lang="zh-CN">中文</a>
</p>

<picture>
  <source media="(max-width: 700px)" srcset="docs/readme/ferry-en-small.png">
  <img src="docs/readme/ferry-en.png" width="100%" alt="Read in phrases, then try again a little faster. The last ferry of the evening slipped away from the pier with a bicycle, two passengers and a crate of oranges.">
</picture>

Here, **slipped away** means *left quietly*. Read the two words together, then add *from the pier*. [Try a full paragraph](docs/guide.md#practice-reading-faster)

Before installing the Chrome extension, unzip the **offline demo** and open `index.html`. Choose **Compare styles** to try plain text, bold phrases, whole words and word starts. There’s no timer or quiz.

## Install in Chrome

1. Unzip `boldlet-0.7.0.zip` into a folder you’ll keep.
2. Go to `chrome://extensions`, enable **Developer mode** and click [**Load unpacked**](extension/guide/install-en-US.png). Select the folder containing `manifest.json`. If you cloned this repository, select [`extension/`](extension/) directly.
3. Choose **Try a sample** in the guide or open an English article. Refresh any tabs you opened before installing.

Click the **b** at the edge of the page to open [settings](extension/guide/action-en-US.png). If you prefer to choose when to use boldlet, turn off **Auto-apply**. Press <kbd>Option</kbd> + <kbd>R</kbd> on Mac or <kbd>Alt</kbd> + <kbd>R</kbd> on Windows to apply your settings to one page.

## Practice with an article

Choose [**Open reader**](extension/guide/reader-en-US.png) and select *slipped away*. Click **Hide in article** to cover that phrase wherever it appears. Read the sentence again, then click **Reveal** to check the wording.

Turn on **Connected speech** and hover over the blue line in *last ferry*. In quick speech, the /t/ at the end of *last* can disappear. In *support to*, the two /t/ sounds can share a single release.

boldlet checks adjacent words against a local US English pronunciation dictionary. The marks suggest possible readings. [See how the cues work](docs/research.md#connected-speech).

## Privacy and compatibility

boldlet processes English text on your device. It saves preferences and paused sites locally. No account, analytics or remote AI service is involved.

It works on ordinary web pages in desktop Chrome 112+ and compatible Chromium browsers. It skips editors, code and navigation. Built-in PDF viewers and embedded frames are outside its scope.

[Reader and vocabulary practice](docs/guide.md#in-the-reader) / [Bionic Reading research and boldlet’s approach](docs/research.md) / [Build and test](docs/development.md)

## License

[MIT + NO CLAUDE (MITNC-1.0)](LICENSE) excludes Anthropic and the other parties defined in Section 2. Bundled fonts and libraries retain their [own licenses](extension/vendor/NOTICE.txt).
