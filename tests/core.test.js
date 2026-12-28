import test from "node:test";
import assert from "node:assert/strict";
import "../extension/core.js";

const { settings, prefixes, defaults } = globalThis.Boldlet;
const starts = (text, options) => prefixes(text, settings(options)).map(([a, b]) => text.slice(a, b));

test("defaults follow the example with entire short words and a partial lead on longer words", () => {
  assert.deepEqual(starts("The ability to communicate complex ideas clearly and effectively"),
    ["The", "abi", "to", "commu", "com", "id", "cle", "and", "effec"]);
});

test("treat hyphenated parts independently and keep suffixes and quotes intact", () => {
  assert.deepEqual(starts("‘We're’ reading well-known writers’ work. Don’t stop!"),
    ["We", "rea", "we", "kn", "wri", "wo", "Don", "st"]);
});

test("do not carve fragments from URLs, numbers, email, mentions or Unicode words", () => {
  assert.deepEqual(starts("https://example.org/test?a=b www.abc.net user+me@test.com x86 read_me foo.js $ABC @me #text café naïve résumé 中文 русский 😀 English"), ["Eng"]);
});

test("boundaries use UTF-16 DOM offsets and preserve punctuation", () => {
  const text = "😀 Reading,\n\treading!";
  assert.deepEqual(prefixes(text), [[3, 6], [13, 16]]);
});

test("length and short-word controls are independent", () => {
  assert.deepEqual(starts("I am the reader", { portion: 70, shortWords: false }), ["read"]);
  assert.deepEqual(starts("I am the reader", { portion: 30 }), ["I", "am", "the", "r"]);
});

test("malformed settings revert to safe defaults", () => {
  assert.deepEqual(settings({ enabled: 0, portion: 101, shortWords: "false" }), defaults);
  for (const value of [32, NaN, -1, 1, "55", 74]) assert.equal(settings({ portion: value }).portion, 50);
  assert.deepEqual(settings({ enabled: false, portion: 35, shortWords: false }),
    { enabled: false, portion: 35, shortWords: false });
});
