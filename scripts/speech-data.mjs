import { dictionary } from "cmu-pronouncing-dictionary";
import { writeFileSync } from "node:fs";

// Compact, lookup-only word edges. Multiple pronunciations that disagree on
// an edge cancel that edge. A documented reduced /t/ or /d/ is an exception.
const codes = {
  B:"b", CH:"c", D:"d", DH:"q", F:"f", G:"g", JH:"j", K:"k", L:"l",
  M:"m", N:"n", P:"p", S:"s", SH:"x", T:"t", TH:"h", V:"v", W:"w", Z:"z",
};
const edges = new Map();
for (const [form, pronunciation] of Object.entries(dictionary)) {
  const word = form.replace(/\(\d+\)$/, "");
  if (!/^[a-z]{2,32}(?:'[a-z]+)?$/.test(word)) continue;
  const sounds = pronunciation.split(" ");
  const first = codes[sounds[0]] || "-";
  const last = codes[sounds.at(-1)] || "-";
  const previous = sounds.at(-2);
  // In "red", "need" and "added" the sound before /d/ is a vowel.
  // Preserve that distinction without enlarging the two-character entry.
  const narrowD = last === "d" && word.endsWith("ed") && /\d$/.test(previous);
  const cluster = (last === "t" && ["K","P","S","F"].includes(previous)) ||
    (last === "d" && ["N","L"].includes(previous) && word !== "and");
  const edge = edges.get(word);
  if (!edge) {
    edges.set(word, { first, narrowD, last:cluster ? last.toUpperCase() : last, previous:cluster ? previous : null });
  } else {
    edge.narrowD ||= narrowD;
    if (edge.first !== first) edge.first = "-";
    if (edge.last.toLowerCase() !== last && sounds.at(-1) !== edge.previous) edge.last = "-";
  }
}

// Index by the first two letters. Search a small string instead of allocating
// a JS object with more than a hundred thousand word keys in every tab.
const buckets = Object.create(null);
for (const [word, {first, last, narrowD}] of edges) {
  if (first === "-" && last === "-") continue;
  const prefix = word.slice(0,2);
  buckets[prefix] ??= "|";
  const terminal = narrowD && last === "d" ? "e" : last;
  buckets[prefix] += word.slice(2) + ":" + first + terminal + "|";
}
writeFileSync("extension/vendor/sounds.json", JSON.stringify(buckets) + "\n");
