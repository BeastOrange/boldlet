import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../extension/speech.js";

const { ranges } = BoldletSpeech;
const marks = text => ranges(text).map(([a,b,s]) => [text.slice(a,b),s]);

test("speech data is absent until explicitly loaded", () => {
  assert.deepEqual(marks("support to"), []);
  BoldletSpeech.init(JSON.parse(readFileSync("extension/vendor/sounds.json", "utf8")));
});

test("mark only the adjacent spellings of a shared consonant", () => {
  assert.deepEqual(marks("Support to. hot tea. good day. Big game. Black cat. Wash shoes."), [
    ["t t","t"], ["t t","t"], ["d d","d"], ["g g","ɡ"], ["ck c","k"], ["sh sh","ʃ"],
  ]);
  assert.deepEqual(marks("Some money. Stopped talking. phone number. right time. orange juice."), [
    ["me m","m"], ["ed t","t"], ["ne n","n"], ["t t","t"], ["ge j","dʒ"],
  ]);
});

test("keep pronounced vowels and the second sound of a consonant cluster outside the cue", () => {
  assert.deepEqual(marks("Red dress. Need directions. Added details. A red door. A soft bed downstairs."), [
    ["d d","d"], ["d d","d"], ["d d","d"], ["d d","d"], ["t b","-t"], ["d d","d"],
  ]);
  assert.deepEqual(marks("Closed doors. Stopped talking. Cross school. Nice scene."), [
    ["ed d","d"], ["ed t","t"], ["ss s","s"], ["ce sc","s"],
  ]);
});

test("distinguish shared sounds from possible cluster reduction", () => {
  assert.deepEqual(marks("Last night. next day. old friend. last time. next town."), [
    ["t n","-t"],["t d","-t"],["d f","-d"],["t t","t"],["t t","t"],
  ]);
  assert.deepEqual(marks("last autumn. next apple. old oak. hot water. hot air."), []);
});

test("respect sound mismatches, punctuation, unfamiliar words and non-prose", () => {
  for (const text of [
    "That thing. With them. This shop. Of friends. Nice cat. King George. Said something.",
    "Support, to. Support— to. Support\nto. support; to. support (to).",
    "SUPPORT to. support TO. mySupport to. support_1 to. 32support to. support to.com.",
    "https://a.com/support to. www.support to. test@support to. 世界support to. xlqzt to.",
  ]) assert.deepEqual(marks(text), [], text);
});

test("preserve offsets, non-breaking space, mixed case and separate boundaries", () => {
  const line = "🌈 We want\u00a0to stop playing. A hot test today.";
  assert.deepEqual(marks(line), [["t\u00a0t","t"],["p p","p"],["t t","t"],["t t","t"]]);
  let last = 0;
  for (const [a,b] of ranges(line)) {
    assert.ok(a >= last && b > a && b <= line.length);
    last = b;
  }
});
