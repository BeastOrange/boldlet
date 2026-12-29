<h1 align="center">
  <img src="docs/readme/wordmark.png" width="238" alt="boldlet">
</h1>

<p align="center"><strong>Learn English and practice reading faster with articles you enjoy.</strong></p>

<p align="center">
  <a href="https://microsoftedge.microsoft.com/addons/detail/hkekhkdclfbgbngdoicajlmpdkjhdhhn"><strong>Get for Edge</strong></a> &nbsp;
  <a href="https://github.com/BeastOrange/boldlet/releases/download/v0.9.0/boldlet-0.9.0.zip">Chrome ZIP</a> &nbsp;
  <a href="https://beastorange.github.io/boldlet/">Try online</a> &nbsp;
  <a href="#the-research-behind-the-exercise">Research</a> &nbsp;
  <a href="README.zh-CN.md" lang="zh-CN">中文</a>
</p>

<picture>
  <source media="(max-width: 700px)" srcset="docs/readme/ferry-en-small.png">
  <img src="docs/readme/ferry-en.png" width="100%" alt="Read in phrases, then try again a little faster. The last ferry of the evening slipped away from the pier with a bicycle, two passengers and a crate of oranges.">
</picture>

**The goal is to read without the highlights.** On English web pages, boldlet marks phrases like **slipped&nbsp;away** (*left quietly*). Turn off the bold and reread a little faster. Then try recognizing the phrase on your own in a new sentence.

*A fishing boat slipped away into the morning mist.* [Try a full paragraph](docs/guide.md#practice-reading-faster)

## The research behind the exercise

[LaBerge and Samuels (1974)](https://www.sciencedirect.com/science/article/pii/0010028574900152 "Toward a theory of automatic information processing in reading") proposed a theory of **automaticity in reading**. As word recognition becomes more automatic, readers can give more attention to what a sentence means.

**Why read in phrases?** [Li et al. (2022)](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2022.845590/full "Insights Into the Processing of Collocations During L2 English Reading: Evidence From Eye Movements") tracked the eyes of 38 native Chinese speakers reading English. They spent less time looking at frequent pairings like *black&nbsp;coffee* than at less common ones like *bitter&nbsp;coffee*.

**Why mark a phrase?** [Boers et al. (2017)](https://onlinelibrary.wiley.com/doi/abs/10.1111/ijal.12141 "Typographic enhancement of multiword units in second language text") found that learners were more likely to recognize phrases they had seen underlined. We adapted that idea, using bold type to draw attention to words that go together.

**Why reread?** [Chang and Millett (2013)](https://files.eric.ed.gov/fulltext/EJ1015754.pdf "Improving reading rates and comprehension through timed repeated reading") studied 26 English learners over 13 weeks of timed practice. Volunteers who read each passage silently five times improved their reading speed more than those who read it once.

**Do bold word starts make reading faster?** Across 100 paragraphs, [Snell (2024)](https://pubmed.ncbi.nlm.nih.gov/38723450/ "No, Bionic Reading does not work") found no significant difference in reading time between bold word starts and plain text. These studies did not test boldlet or its two-pass exercise.

[Study methods, findings and limitations](docs/research.md)

## Installation

Try the [four reading styles](https://beastorange.github.io/boldlet/compare.html#styles) without installing anything. To practice offline, unzip the [offline demo](https://github.com/BeastOrange/boldlet/archive/refs/heads/gh-pages.zip) and open `index.html`.

### Install in Edge

In desktop Edge, open [boldlet on Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/hkekhkdclfbgbngdoicajlmpdkjhdhhn). Select **Get**, then **Add extension**.

### Install in Chrome

1. Download the [Chrome ZIP](https://github.com/BeastOrange/boldlet/releases/download/v0.9.0/boldlet-0.9.0.zip) and unzip it into a folder you’ll keep.
2. Go to `chrome://extensions`, enable **Developer mode** and click [**Load unpacked**](extension/guide/install-en-US.png). Select the folder containing `manifest.json`. If you cloned this repository, select [`extension/`](extension/) directly.

**Update the Chrome extension manually.** Extract the [latest extension ZIP](https://github.com/BeastOrange/boldlet/releases/latest) into the same folder. Click **Reload** on boldlet in `chrome://extensions`, then refresh your article.

## Start reading

Choose **Try a sample** in the guide or open an English article. Refresh any tabs you opened before installing.

Click the **b** at the edge of the page to open [settings](extension/guide/action-en-US.png). If you prefer to choose when to use boldlet, turn off **Auto-apply**. Press <kbd>Option</kbd> + <kbd>R</kbd> on Mac or <kbd>Alt</kbd> + <kbd>R</kbd> on Windows to apply your settings to one page.

## Practice with an article

Choose [**Open reader**](extension/guide/reader-en-US.png) and select *slipped away*. Click **Hide in article** to cover that phrase wherever it appears. Read the sentence again, then click **Reveal** to check the wording.

Turn on **Connected speech** and hover over the blue line in *last ferry*. In quick speech, the /t/ at the end of *last* can disappear. In *support to*, the two /t/ sounds can share a single release.

boldlet checks adjacent words against a local US English pronunciation dictionary. The marks suggest possible readings. [See how the cues work](docs/research.md#connected-speech).

## Save a passage as an image

[Make a reading card in your browser](https://beastorange.github.io/boldlet/#card) without installing the extension.

Select a few lines, open boldlet and choose [**Make card**](docs/guide.md#make-a-reading-card). Edit the quote and source, then choose a square, portrait or story frame. Keep the words plain, emphasize a phrase or mark connected speech. The wordmark is optional. Save or copy the PNG when the preview looks right.

## Privacy and compatibility

boldlet processes English text on your device. It saves preferences and paused sites locally. No account, analytics or remote AI service is involved.

It works on ordinary web pages in desktop Microsoft Edge, Chrome 112+ and compatible Chromium browsers. It skips editors, code and navigation. Built-in PDF viewers and embedded frames are outside its scope.

[User guide](docs/guide.md) / [Reader and vocabulary practice](docs/guide.md#in-the-reader) / [Privacy](https://beastorange.github.io/boldlet/privacy.html) / [Build and test](docs/development.md)

## License

[MIT + NO CLAUDE (MITNC-1.0)](LICENSE) excludes Anthropic and the other parties defined in Section 2. Bundled fonts and libraries retain their [own licenses](extension/vendor/NOTICE.txt).
