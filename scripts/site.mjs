// Publish only static examples and presentation controls. No content scripts,
// browser permissions, private repository history or extension archive.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import octicons from "@primer/octicons";
import "../extension/vendor/english.js";
import "../extension/vendor/tagger.js";
import "../extension/emphasis.js";
import "../extension/core.js";
import "../extension/speech.js";
BoldletSpeech.init(JSON.parse(readFileSync("extension/vendor/sounds.json","utf8")));
import "../extension/trials.js";
const dest = "dist/site";
mkdirSync(dest + "/vendor", { recursive: true });
mkdirSync(dest + "/guide", { recursive: true });
const mark = octicons["mark-github"].toSVG({width:20, height:20});
writeFileSync(dest + "/index.html", readFileSync("web/index.html", "utf8").replace("<!-- github-mark -->", mark));
for (const file of ["site.css", "site.js"]) copyFileSync("web/" + file, dest + "/" + file);
for (const file of ["ui.css","contrast.js","display.js","core.js","recall.js","compare.html","compare.js","compare.css","type.css","type.js","guide.html","guide.css","guide.js","vendor/font-select.js","vendor/colors.css","vendor/newsreader.woff2","icons/128.png"]) {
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
  "Radix Colors 3.0" + licenses.split("Radix Colors 3.0")[1] +
  "\nOcticons\n\n" + readFileSync("node_modules/@primer/octicons/LICENSE", "utf8"));
const samples = JSON.parse(readFileSync("extension/passages.json", "utf8"));
for (const sample of samples) {
  // Precompute just the sample passages with the live extension engine.
  sample.paragraphs = sample.paragraphs.slice(0,3).map(text => {
    const variants = {};
    for (const mode of Boldlet.modes) variants[mode] = BoldletEmphasis.ranges(text, { mode });
    return { text, variants, links:BoldletSpeech.ranges(text) };
  });
}
writeFileSync(dest + "/samples.js", "const samples = " + JSON.stringify(samples) + ";\n");
for (const story of BoldletTrials) {
  story.variants = {};
  for (const mode of Boldlet.modes) {
    story.variants[mode] = story.paragraphs.map(text => BoldletEmphasis.ranges(text, {mode}));
  }
}
writeFileSync(dest + "/trials.js", "globalThis.BoldletTrials = " + JSON.stringify(BoldletTrials) + ";\n");
writeFileSync(dest + "/.nojekyll", "");
