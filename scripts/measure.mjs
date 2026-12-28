// Descriptive typography counts only. No inference about a reader's ability.
import { readFileSync } from "node:fs";
import "../extension/vendor/english.js";
import "../extension/vendor/tagger.js";
import "../extension/emphasis.js";
import "../extension/core.js";
import "../extension/trials.js";

const sample = readFileSync("demo/index.html","utf8").match(/id="reading">([^<]+)/)[1];
const examples = JSON.parse(readFileSync("extension/passages.json"));
const passages = [
  ["Original example",[sample]],
  ["Reader samples",examples.flatMap(story => story.paragraphs)],
  ["Comparison",BoldletTrials.flatMap(story => story.paragraphs)],
];
const words = /\b[A-Za-z]+\b/g;
for (const [name,paragraphs] of passages) {
  const stats = ["original","v0.1.0",...Boldlet.modes].map(mode => {
    let runs = 0, marked = 0, total = 0, ink = 0, letters = 0, cuts = 0;
    for (const text of paragraphs) {
      const tokens = [...text.matchAll(words)];
      // The old default emphasized short words and floored half of longer ones.
      const ranges = mode === "original" ? [] : mode === "v0.1.0"
        ? [...text.matchAll(/[a-z]+(?:['’][a-z]+)*/ig)].map(({0:term,index}) => {
          const n = term.split(/['’]/)[0].length;
          return [index,index + (n <= 3 ? n : Math.floor(n / 2))];
        })
        : BoldletEmphasis.ranges(text, {mode});
      runs += ranges.length;
      for (const {0:word,index} of tokens) {
        total++;
        letters += word.length;
        const range = ranges.find(([a,b]) => a <= index && index < b);
        if (!range) continue;
        marked++;
        ink += Math.min(word.length,range[1] - index);
        if (range[1] < index + word.length) cuts++;
      }
    }
    return {mode,runs,words:marked + "/" + total,letters:ink + "/" + letters,cuts};
  });
  console.log(name);
  console.table(stats);
}
