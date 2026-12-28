# Boldlet

**English** · [简体中文](README.zh-CN.md)

Boldlet (pronounced *bold-let*) gives your eyes a starting point in each English word. It bolds the first few letters while you read an article in Chrome. The words, punctuation and order stay the same.

![The same English paragraph before and after Boldlet emphasizes word beginnings](docs/reading.png)

## Install in Chrome

1. Download and unzip the project, or clone this repository. Keep the folder somewhere permanent.
2. Open `chrome://extensions/` and enable **Developer mode**.
3. Click **Load unpacked** and select the [`extension/`](extension/) folder. If you have the smaller `boldlet-0.1.0.zip` package, unzip it and select the folder that directly contains `manifest.json`.
4. Refresh an English article. Pin **Boldlet** from Chrome’s Extensions menu to keep the controls handy.

Boldlet starts enabled. No account, build step or API key is needed. For updates, replace the files in the same folder, click **Reload** on the extensions page and refresh your article.

## Find a comfortable setting

<img src="docs/popup-en.png" width="360" alt="Boldlet popup with a live sample, bold length, short words and a site pause button">

- **On / Off** changes all supported tabs. Turning it off restores the original text.
- **Show original** switches only the sample so you can compare both versions of the same sentence.
- **Bold length** adjusts the leading portion from 30% to 70%. At 50%, *reading* becomes **rea**ding. The sample responds as you drag. Open pages update when you release the slider.
- **Short words** bolds words of one to three letters in full. Switch it off to leave them plain.
- **Pause here** remembers this hostname. Pausing `news.example.org` leaves `example.org` alone. Choose **Resume here** to undo it.

Try reading one paragraph, then look away and summarize it in a sentence. Compare with a similar paragraph with Boldlet off. Use the setting that makes it easier to follow the argument. The goal is to support English reading practice. A speed or comprehension gain is not guaranteed.

## Where it works

Boldlet targets desktop Chromium browsers that support Manifest V3. It runs in the main document of ordinary HTTP and HTTPS pages, including text added after the page loads. The popup follows Chrome’s interface language and supports English and Simplified Chinese.

- It respects explicit language tags and combines sentence clues with [Chrome's language detector](https://developer.chrome.com/docs/extensions/reference/api/i18n#method-detectLanguage). On a page marked as another language, a passage needs its own English tag. Short, multilingual or incorrectly tagged text can be missed or misclassified.
- It skips editing fields, forms, code, navigation, hidden elements, and direct flex and grid text. A short word on its own in a separate text node can stay plain. Text in frames, shadow trees, images, built-in PDF viewers and browser pages is outside its scope.
- Bold type can change line breaks. If a site uses a custom renderer or behaves unexpectedly, pause Boldlet there and reload the page.

## What stays on your device

Chrome grants [content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts) access to HTTP and HTTPS pages so Boldlet can format text as you browse. The extension uses `storage` for local preferences and paused hostnames. It sends no page content to a server, records no reading history and includes no analytics or remote scripts.

## Run the checks

The extension loads directly from source. For development, use Node.js 22+ and Python 3.9+ for packaging.

```sh
npm ci
npm test
npx playwright install chromium
npm run test:browser
npm run package
```

The browser suite opens an isolated Chrome for Testing profile, loads the unpacked extension, and exercises local fixtures and the real toolbar popup. Set `BOLDLET_LOCALE=zh-CN` for the Chinese popup, `BOLDLET_DIR` for a different unpacked folder or `CHROMIUM_PATH` for a compatible Chrome for Testing executable. The package is written to `dist/boldlet-0.1.0.zip`.

To see the [comparison page](demo/index.html) locally, run `python3 -m http.server 8080 --bind 127.0.0.1 --directory demo` and visit [127.0.0.1:8080](http://127.0.0.1:8080/) with Boldlet enabled.
