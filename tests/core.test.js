import test from "node:test";
import assert from "node:assert/strict";
import "../extension/vendor/english.js";
import "../extension/emphasis.js";
import "../extension/core.js";

const { settings, prefixes, defaults } = globalThis.Boldlet;
const starts = (text, options) => prefixes(text, settings(options)).map(([a,b]) => text.slice(a,b));
const strong = { strength: "strong" };

test("natural English chunks can end at different points for equally long words", () => {
  assert.deepEqual(starts("reading morning ability English", strong), ["read", "morn", "abil", "Eng"]);
  assert.deepEqual(starts("beautiful sunlight communication understanding", strong),
    ["beau", "sun", "com", "under"]);
});

test("protect digraphs, complete vowel groups and contractions", () => {
  assert.deepEqual(starts("We're reading thoughtful writers’ well-known books.", strong),
    ["read", "thought", "writ", "kn", "boo"]);
  assert.deepEqual(starts("I am the cat and you are a fox."), []);
  assert.deepEqual(starts("I am the cat and you are a fox.", { shortWords: true }), ["cat", "fox"]);
});

test("common function words, acronyms, identifiers and non-English spellings stay plain", () => {
  assert.deepEqual(starts("https://example.org/test?a=b www.abc.net user+me@test.com x86 myWord read_me foo.js $ABC @me #text café naïve résumé 中文 русский GPU HTML 😀 English"), ["Eng"]);
});

test("use UTF-16 DOM offsets, suppress repeats and start fresh for new phrases", () => {
  const text = "😀 Reading,\n\treading!";
  assert.deepEqual(prefixes(text), [[3, 7], [13, 17]]);
  assert.deepEqual(starts("Reading reading reading."), ["Read"]);
  assert.deepEqual(starts("Reading reading reading.", strong), ["Read", "read", "read"]);
});

test("stronger settings add cues without moving earlier cuts", () => {
  const text = "Every sunny afternoon brings another opportunity for ordinary people to discover fascinating things.";
  const [light, balanced, bold] = ["light", "balanced", "strong"].map(strength => prefixes(text, { strength }));
  assert.ok(light.length > 0 && light.length < balanced.length && balanced.length < bold.length);
  for (const [less, more] of [[light, balanced], [balanced, bold]]) {
    for (const range of less) assert.ok(more.some(([s,e]) => s === range[0] && e === range[1]));
  }
});

test("ignore retired percentages and validate settings without losing site preferences", () => {
  assert.deepEqual(settings({ enabled: 0, strength: "???", shortWords: "false", portion: 70 }), defaults);
  assert.deepEqual(settings({ enabled: false, strength: "light", shortWords: true }),
    { enabled: false, strength: "light", shortWords: true });
});
