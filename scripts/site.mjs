// Publish only static examples and presentation controls. No content scripts,
// browser permissions, private repository history or extension archive.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { siteBase, writePages } from "./pages.mjs";
import "../extension/vendor/english.js";
import "../extension/vendor/tagger.js";
import "../extension/emphasis.js";
import "../extension/core.js";
import "../extension/speech.js";
const sounds = JSON.parse(readFileSync("extension/vendor/sounds.json","utf8"));
BoldletSpeech.init(sounds);
const base = siteBase(process.env.BOLDLET_SITE_URL);
import "../extension/trials.js";
const dest = "dist/site";
mkdirSync(dest + "/vendor", { recursive: true });
mkdirSync(dest + "/guide", { recursive: true });
for (const file of [
  "site.css", "site.js", "lesson.css", "lesson.js", "routes.js", "routes.css", "info.css", "info.js",
  "share-en.png", "share-zh.png", "share-compare-en.png", "share-compare-zh.png",
  "share-speech-en.png", "share-speech-zh.png",
]) copyFileSync("web/" + file, dest + "/" + file);
// The checker loads this file only after the reader requests pronunciation cues.
writeFileSync(dest+"/sounds.js", "BoldletSpeech.init("+JSON.stringify(sounds)+");\n");
for (const file of ["ui.css","contrast.js","display.js","core.js","card-layout.js","card.js","card.css","language.js","emphasis.js","vendor/english.js","vendor/tagger.js","recall.js","speech.js","compare.js","compare.css","type.css","type.js","guide.css","guide.js","vendor/font-select.js","vendor/colors.css","vendor/newsreader.woff2","icons/128.png"]) {
  copyFileSync("extension/" + file, dest + "/" + (file.startsWith("icons") ? "icon.png" : file));
}
for (const screen of [
  "install", "install-night", "install-small", "install-small-night", "action", "action-cream", "action-night",
  "reader", "reader-cream", "reader-night",
]) {
  for (const locale of ["en-US","zh-CN"]) {
    const png = `guide/${screen}-${locale}.png`;
    copyFileSync("extension/" + png, dest + "/" + png);
  }
}
for (const screen of ["launcher","launcher-small","excerpt"]) {
  for (const paper of ["","-cream","-night"]) {
    const png = "guide/" + screen + paper + ".png";
    copyFileSync("extension/" + png, dest + "/" + png);
  }
}
copyFileSync("LICENSE", dest + "/LICENSE.txt");
const licenses = readFileSync("extension/vendor/NOTICE.txt", "utf8");
writeFileSync(dest + "/NOTICE.txt", licenses.split("Mozilla Readability")[0] +
  "Hyphen 1.14.1" + licenses.split("Hyphen 1.14.1")[1] +
  "\nOcticons\n\n" + readFileSync("node_modules/@primer/octicons/LICENSE", "utf8"));
// A local script works on both HTTPS and file:// without cross-origin fetch.
writeFileSync(dest + "/vendor/sounds.js", "BoldletSpeech.init(" + JSON.stringify(sounds) + ");\n");
const samples = JSON.parse(readFileSync("extension/passages.json", "utf8"));
for (const sample of samples) {
  // Precompute just the sample passages with the live extension engine.
  sample.paragraphs = sample.paragraphs.slice(0,3).map(text => {
    const variants = {};
    for (const mode of Boldlet.modes) variants[mode] = BoldletEmphasis.ranges(text, { mode });
    return { text, variants, links:BoldletSpeech.ranges(text) };
  });
}
writePages(dest,base,samples[0]);
writeFileSync(dest + "/samples.js", "const samples = " + JSON.stringify(samples) + ";\n");
for (const story of BoldletTrials) {
  story.variants = {};
  for (const mode of Boldlet.modes) {
    story.variants[mode] = story.paragraphs.map(text => BoldletEmphasis.ranges(text, {mode}));
  }
}
writeFileSync(dest + "/trials.js", "globalThis.BoldletTrials = " + JSON.stringify(BoldletTrials) + ";\n");
writeFileSync(dest + "/.nojekyll", "");
