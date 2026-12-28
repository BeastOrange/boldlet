import test from "node:test";
import assert from "node:assert/strict";
import "../extension/vendor/english.js";
import "../extension/vendor/tagger.js";
import "../extension/emphasis.js";
import "../extension/core.js";
import "../extension/language.js";

const { languageOf, ranges } = globalThis.BoldletLanguage;
const classify = (language, isReliable = true) =>
  async () => ({ isReliable, languages: [{ language, percentage: 100 }] });
async function selected(text, hint = "unknown", detector = classify("und", false)) {
  return (await ranges(text, hint, Boldlet.defaults, detector)).map(([a, b]) => text.slice(a, b));
}

test("obey regional tags, unknown metadata and explicit non-English boundaries", async () => {
  const tagged = (lang) => ({ closest: () => ({ getAttribute: () => lang }) });
  for (const tag of ["en", "EN-US", "en-GB", "en-IN"]) assert.equal(languageOf(tagged(tag)), "en");
  for (const tag of ["", "und", "mul"]) assert.equal(languageOf(tagged(tag)), "unknown");
  for (const tag of ["zh-CN", "fr", "es-MX", "enough"]) assert.equal(languageOf(tagged(tag)), "other");
  assert.equal(languageOf({ closest: () => null }), "unknown");
  assert.deepEqual(await selected("The cat is reading a book.", "other", classify("en")), []);
});

test("correct unreliable predictions for short English prose", async () => {
  assert.deepEqual(await selected("Read a little each day.", "unknown", classify("fy", false)),
    ["day"]);
  assert.deepEqual(await selected("Hello world", "unknown", classify("ky", false)), ["world"]);
  assert.deepEqual(await selected("Thoughtful readers notice patterns.", "unknown", classify("en")),
    ["Thoughtful readers"]);
});

test("do not mistake other Latin-script sentences for English under a generic page tag", async () => {
  for (const line of ["Bonjour le monde.", "Hola mundo!", "Este es un libro.", "Guten Tag!", "Ciao mondo!"]) {
    assert.deepEqual(await selected(line, "en", classify("fr", false)), []);
  }
  assert.deepEqual(await selected("Lisez attentivement chaque phrase.", "en", classify("fr")), []);
  assert.deepEqual(await selected("你好，世界。日本語です。"), []);
});

test("classify separate sentences in a mixed paragraph without losing their offsets", async () => {
  assert.deepEqual(await selected("你好！ Bonjour le monde. The book is open. Hola mundo!"),
    ["book"]);
});

test("a page-level language alone is insufficient for ambiguous phrases or embedded Latin abbreviations", async () => {
  assert.deepEqual(await selected("Bom dia!", "en", classify("pt", false)), []);
  assert.deepEqual(await selected("请使用 GPU。", "en"), []);
  assert.deepEqual(await selected("英語：The book is open.", "en"), ["book"]);
});

test("fail closed on ambiguous unmarked text if the detector is unavailable", async () => {
  assert.deepEqual(await selected("Sans aucun doute.", "unknown", () => { throw Error(); }), []);
});
