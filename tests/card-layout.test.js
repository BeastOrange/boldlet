import test from "node:test";
import assert from "node:assert/strict";
import "../extension/card-layout.js";

const {wrap, pieces} = BoldletCardLayout;
const length = s => [...s.normalize("NFC")].length;

test("cards keep words, punctuation and paragraph offsets at every weight", () => {
  const text = "On the far shore,\n\nlights came on.";
  const lines = wrap(text, length, 11);
  assert.deepEqual(lines.map(l => text.slice(l.start,l.end)), ["On the far","shore,","lights came","on."]);
  assert.deepEqual(lines.map(l => l.paragraph), [false,true,false,false]);
  assert.deepEqual(pieces(lines[0], [[3,16]]), [[0,3,false],[3,10,true]]);
  assert.deepEqual(pieces(lines[1], [[3,16]]), [[11,16,true],[16,17,false]]);
  for (const line of lines) {
    const runs = pieces(line, [[0,2],[3,16],[21,23]]);
    assert.equal(runs.map(([a,b]) => text.slice(a,b)).join(""), text.slice(line.start,line.end));
  }
});

test("an overlong word wraps safely on grapheme boundaries, without losing text", () => {
  for (const text of ["Cafe\u0301s", "ABCDEFGHIJKLMNOPQRST", "𝟙𝟚𝟛𝟜𝟝𝟞"]) {
    const lines = wrap(text, length, 2).map(l => text.slice(l.start,l.end));
    assert.equal(lines.join(""),text);
    assert.ok(lines.every(line => line && length(line) <= 2 && !/^\p{M}/u.test(line)));
  }
  assert.deepEqual(wrap("  \n  ", length, 2), []);
});
test("a connected pair wraps as a single unit unless it is wider than the card", () => {
  const text = "We met last night.";
  const connected = [[10,13]];
  const rows = max => wrap(text, length, max, connected).map(({start,end}) => text.slice(start,end));
  assert.deepEqual(rows(12), ["We met","last night."]);
  assert.deepEqual(rows(7), ["We met","last","night."]);
});
