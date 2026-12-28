import test from "node:test";
import assert from "node:assert/strict";
import "../extension/vendor/english.js";
import "../extension/vendor/tagger.js";
import "../extension/emphasis.js";
import "../extension/core.js";
import "../extension/language.js";
import "../extension/speech.js";
import { readFileSync } from "node:fs";
BoldletSpeech.init(JSON.parse(readFileSync("extension/vendor/sounds.json", "utf8")));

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

test("use a dictionary match only as a short English hint and keep it opt-in", async () => {
  const cache = new Map();
  let checks = 0;
  const detect = () => { checks++; return classify("und", false)(); };
  const check = (hint, linking) => BoldletLanguage.analyze(
    "black cat", hint, { linking, emphasis:false }, detect, cache);
  assert.deepEqual((await check("en",false)).links, []);
  assert.deepEqual((await check("en",true)).links, [[3,7,"k"]]);
  assert.deepEqual((await check("en",false)).links, []);
  assert.equal(checks,1);
  assert.deepEqual((await check("unknown",true)).links, []);
  assert.deepEqual((await check("other",true)).links, []);
  assert.deepEqual((await BoldletLanguage.analyze("Black cat", "en", {linking:true}, classify("de"))).links, []);
});

test("reuse phrase analysis without reclassifying or reusing old ranges across settings", async () => {
  let calls = 0;
  const cache = new Map();
  const analyze = mode => BoldletLanguage.analyze("Small villages.", "en", {mode}, () => {
    calls++;
    return classify("en")();
  }, cache);
  assert.deepEqual((await analyze("groups")).ranges,[[0,14]]);
  assert.deepEqual((await analyze("words")).ranges,[[6,14]]);
  assert.equal(calls,1);
});

test("cancel an obsolete language check without caching the rest of its article", async () => {
  let current = true;
  const cache = new Map();
  const result = await BoldletLanguage.analyze("Small villages. The first boat arrived.", "en",
    {mode:"groups"}, () => { current = false; return classify("en")(); }, cache, () => current);
  assert.deepEqual(result, {ranges:[],links:[]});
  assert.equal(cache.size,1);
});

test("fail closed on ambiguous unmarked text if the detector is unavailable", async () => {
  assert.deepEqual(await selected("Sans aucun doute.", "unknown", () => { throw Error(); }), []);
});

test("load pronunciation data once for eligible text, discard late loads and reuse only offsets", async t => {
  const data = JSON.parse(readFileSync("extension/vendor/sounds.json", "utf8"));
  const requests = [];
  globalThis.location = {protocol:"https:"};
  const base = "chrome-extension://test/";
  globalThis.chrome = { runtime:{ getURL: path => base + path } };
  t.mock.method(globalThis, "fetch", (url, options) => {
    assert.equal(url, base + "vendor/sounds.json");
    assert.deepEqual(options,{ credentials:"omit",referrerPolicy:"no-referrer" });
    return new Promise(resolve => requests.push(value => resolve({ok:true,json:() => value})));
  });
  t.after(() => {
    BoldletSpeech.init(data);
    delete globalThis.location;
    delete globalThis.chrome;
  });
  BoldletSpeech.release();
  const cache = new Map();
  const analyze = (s, hint="en", linking=true) => BoldletLanguage.analyze(s,hint,{linking},classify("en"),cache);
  await analyze("support to","other");
  await analyze("support to","en",false);
  await analyze("他在读一本书。");
  await analyze("Navigation");
  await analyze("support, to");
  assert.equal(requests.length,0);
  const old = analyze("support to");
  const joined = analyze("black cat");
  assert.equal(requests.length,1);
  BoldletSpeech.release();
  requests[0](data);
  assert.deepEqual((await old).links,[]);
  assert.deepEqual((await joined).links,[]);
  assert.equal(BoldletSpeech.ready,false);
  const retry = analyze("support to");
  assert.equal(requests.length,2);
  requests[1](data);
  assert.deepEqual((await retry).links, [[6,9,"t"]]);
  BoldletSpeech.release();
  assert.deepEqual((await analyze("support to")).links,[[6,9,"t"]]);
  assert.equal(BoldletSpeech.ready,false);
  assert.equal(requests.length,2);
});
