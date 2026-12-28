import test from "node:test";
import assert from "node:assert/strict";
import "../extension/vendor/english.js";
import "../extension/vendor/tagger.js";
import "../extension/emphasis.js";
import "../extension/core.js";

const { settings, defaults, modes } = globalThis.Boldlet;
const { ranges } = globalThis.BoldletEmphasis;
const marked = (text, mode) => ranges(text, { mode }).map(([a,b]) => text.slice(a,b));
const starts = text => marked(text, "starts");
const sample = "The ability to communicate complex ideas clearly and effectively is one of the most valuable skills in professional life. Successful communication requires a deep understanding of both the subject matter and the intended audience.";

test("use complete adjacent phrases, not a ranked list of long words", () => {
  assert.deepEqual(marked(sample), ["complex ideas", "valuable skills", "professional life",
    "Successful communication", "deep understanding", "subject matter", "intended audience"]);
  assert.deepEqual(marked(sample, "words"), ["ideas", "skills", "life", "communication",
    "understanding", "matter", "audience"]);
  const t = "A red bus pulled away from the bus stop.";
  assert.deepEqual(marked(t), ["red bus", "pulled away", "bus stop"]);
  assert.deepEqual(marked(t,"words"), ["bus", "pulled", "stop"]);
  assert.deepEqual(marked("The test was unexpectedly difficult."), ["test"]);
});

test("use spelling boundaries for equally long words in word-start mode", () => {
  assert.deepEqual(starts("reading morning ability English"), ["read", "morn", "abil", "Eng"]);
  assert.deepEqual(starts("beautiful sunlight communication understanding"),
    ["beau", "sun", "com", "under"]);
});

test("protect clusters, short words, contractions and recurring words", () => {
  assert.deepEqual(starts("We're reading thoughtful writers’ well-known books."),
    ["read", "thought", "writ", "known", "books"]);
  assert.deepEqual(starts("I am the cat and you are a fox."), ["cat", "fox"]);
  assert.deepEqual(starts("Reading reading reading."), ["Read", "read", "read"]);
  assert.deepEqual(marked("We're on the far shore."), ["far shore"]);
});

test("leave urls, acronyms, identifiers and non-English spellings plain", () => {
  const text = "https://example.org/test?a=b www.abc.net user+me@test.com x86 myWord read_me foo.js $ABC @me #text café naïve résumé 中文 русский GPU HTML 😀";
  for (const mode of modes) assert.deepEqual(marked(text, mode), []);
  assert.deepEqual(starts(text + " English"), ["Eng"]);
});

test("keep UTF-16 offsets intact and respect punctuation", () => {
  assert.deepEqual(ranges("😀 Reading,\n\treading!", { mode: "starts" }), [[3,7],[13,17]]);
  assert.deepEqual(marked("😀 A red bus. A big sky."), ["red bus", "big sky"]);
  assert.deepEqual(marked("The water, blue sky and a red bus."), ["blue sky", "red bus"]);
  for (const mode of modes) {
    const text = "😀\n" + sample + " A red bus.  A big sky.";
    let previous = 0;
    for (const [a,b] of ranges(text, {mode})) {
      assert.ok(a >= previous && b > a && b <= text.length);
      assert.match(text.slice(a,b), /^[a-z ]+$/i);
      previous = b;
    }
  }
});

test("changing ink does not move or add cues in any mode", () => {
  for (const mode of modes) {
    const result = Boldlet.strengths.map(strength => ranges(sample, { mode, strength }));
    assert.deepEqual(result[0], result[1]);
    assert.deepEqual(result[1], result[2]);
  }
});

test("retire fixed percentages and old density settings while keeping a disabled extension off", () => {
  assert.deepEqual(settings({ enabled: 0, mode: "other", strength: "???", portion: 70 }), defaults);
  assert.deepEqual(settings({ enabled: false, strength: "light", mode: "words", shortWords: false }),
    { enabled: false, strength: "light", mode: "words", linking: false });
  assert.equal(settings({linking:"true"}).linking, false);
  assert.equal(settings({linking:true}).linking, true);
});

test("avoid stray adverbs, crossing a comma or cutting a compound after a determiner", () => {
  assert.deepEqual(marked("The small village sits at the foot of the mountain."),
    ["small village","foot of the mountain"]);
  assert.deepEqual(marked("He did not notice the sound of the door closing.", "words"), ["sound"]);
  assert.deepEqual(marked("Book prices fell by more than a third over five years."), ["five years"]);
  assert.ok(!marked("She took the boxes that nobody had collected back to the post office.").includes("collected back"));
  assert.ok(!marked("They waited in front of the post office.").includes("front of the post"));
});

test("keep the familiar stem when inflection doubles the final consonant", () => {
  assert.deepEqual(starts("slipped running stopped planning skipping swimming forgetting"),
    ["slip","run","stop","plan","skip","swim","forget"]);
  assert.deepEqual(starts("passing called buzzing"), ["pass","call","buzz"]);
});
