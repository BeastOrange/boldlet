// Every range uses offsets in the original UTF-16 string. The tagger only
// supplies grammatical hints. Its normalized text is never rendered.
globalThis.BoldletEmphasis = (() => {
  const sentences = new Intl.Segmenter("en", { granularity: "sentence" });
  const quiet = new Set((
    "a an the and but nor for or yet so as at by from in of on to up with into over " +
    "under after before about than through between out off like this that these those " +
    "he she it i we you they me him her them us my your its his our their who whom " +
    "which what when where why how there here then very just even only also more most " +
    "are is am be been being was were do does did have has had may can will would " +
    "could should shall might must not if while because each every some any all both " +
    "one two first other such much many still well anything something nothing someone"
  ).split(" "));
  const tokens = /(?:https?:\/\/|ftp:\/\/|www\.)[^\s<>"“”]+|[\p{L}\p{M}\p{N}_@#$]+(?:[.’'+-][\p{L}\p{M}\p{N}_@#$]+)*/giu;
  const lexical = /^[a-zA-Z]+(?:['’][a-zA-Z]+)*(?:-[a-zA-Z]+(?:['’][a-zA-Z]+)*)*$/;
  const clusters = /eigh|igh|ough|augh|tch|dge|sch|ph|sh|ch|th|wh|qu|ck|ng|ee|oo|ea|ai|ay|oa|ou|ow|oi|oy|au|aw|ie|ue|ei/gi;

  function eligible(word) {
    return word.length > 1 && word.length <= 48 && lexical.test(word) &&
      !/^[A-Z]+$|[a-z][A-Z]/.test(word);
  }

  // Spelling boundaries, not pronunciations. For a short word or an
  // uncertain break keep the whole shape instead of guessing a percentage.
  function cue(word) {
    const n = word.length;
    if (n <= 4) return n;
    // A short stressed vowel often doubles the final consonant before -ed
    // and -ing. Do not strip lexical doubles such as pass, call or buzz.
    const doubled = /^(.+[aeiou]([bdgmnprt]))\2(?:ed|ing)$/.exec(word);
    if (doubled) return doubled[1].length;
    const blocked = new Set();
    for (const group of word.matchAll(clusters)) {
      for (let j = 1; j < group[0].length; j++) blocked.add(group.index + j);
    }
    const points = [];
    let cursor = 0;
    for (const part of englishBreaks(word).split("|")) {
      cursor += part.length;
      if (cursor >= 2 && cursor <= 6 && cursor <= n - 2 && !blocked.has(cursor)) points.push(cursor);
    }
    if (points.length) return points[0] === 2 && points[1] <= 5 ? points[1] : points[0];
    const suffix = word.match(/(?:ing|less|ness|ful|ment|ers?|ed|ly|able|ish|est)$/);
    if (suffix && suffix.index >= 3 && !blocked.has(suffix.index)) return suffix.index;
    return n;
  }

  function starts(text) {
    const ranges = [];
    for (const match of text.matchAll(tokens)) {
      if (!eligible(match[0])) continue;
      let start = match.index;
      for (const part of match[0].split("-")) {
        const stem = part.split(/['’]/, 1)[0];
        const word = stem.toLowerCase();
        if (eligible(stem) && !quiet.has(word)) ranges.push([start, start + cue(word)]);
        start += part.length + 1;
      }
    }
    return ranges;
  }

  // A split contraction can have a second, empty implied term. Reject an
  // uncertain alignment rather than moving an accent to a different word.
  function tagged(text) {
    const tags = new Map();
    let cursor = 0;
    for (const term of BoldletTagger(text).termList()) {
      if (!term.text) continue;
      const pos = text.indexOf(term.text, cursor);
      if (pos < 0 || /[a-z]/i.test(text.slice(cursor, pos))) break;
      tags.set(pos, term.tags);
      cursor = pos + term.text.length;
    }
    const words = [];
    for (const match of text.matchAll(tokens)) {
      const start = match.index;
      const raw = match[0];
      const tag = tags.get(start);
      const word = raw.toLowerCase();
      const usable = tag && eligible(raw) && !quiet.has(word) &&
        !tag.has("Pronoun") && !tag.has("Possessive") && !tag.has("Auxiliary");
      const noun = usable && tag.has("Noun") && !tag.has("Value");
      const verb = usable && tag.has("Verb") && !tag.has("Copula");
      const modifier = eligible(raw) && !/^(over|under|about|around)$/.test(word) &&
        (tag?.has("Adjective") || tag?.has("Value"));
      const linked = words.length > 0 && /^[ \t\u00a0]+$/.test(text.slice(words.at(-1).end, start));
      words.push({ start, end: start + raw.length, linked, word, noun, verb, modifier,
        compound: noun && !tag.has("Plural"),
        particle: tag?.has("Particle") || /^(away|apart)$/.test(word) });
    }
    return words;
  }

  function chunks(text) {
    const words = tagged(text);
    const groups = [], heads = [];
    for (let i = 0; i < words.length; i++) {
      const a = words[i], b = words[i + 1], c = words[i + 2], d = words[i + 3];
      if (!b?.linked) continue;
      let last, head;
      if (a.verb && b.particle) {
        // "slipped away", "grew up"
        last = b;
        head = a;
      } else if (a.noun && b.word === "of" && c?.linked && c.noun) {
        // "crate of oranges"
        last = head = c;
      } else if (a.noun && b.word === "of" && c?.linked && c.word === "the" &&
          d?.linked && d.noun && !(words[i+4]?.linked && words[i+4].noun)) {
        // Do not truncate a following compound, e.g. "the post office".
        last = d;
        head = a;
      } else if (a.modifier && b.modifier && c?.linked && c.noun) {
        last = head = c;
      } else if ((a.modifier || a.compound) && b.noun) {
        // "far shore", "bus stop". Short words have equal standing.
        last = head = b;
      } else continue;
      groups.push([a.start, last.end]);
      heads.push([head.start, head.end]);
      i += last === d ? 3 : last === c ? 2 : 1;
    }
    if (groups.length) return {groups, words:heads};
    // A simple clause may have no multiword unit. Prefer its first noun,
    // then its lexical verb. Do not pick a word just because it is long.
    const head = words.find(w => w.noun) || words.find(w => w.verb);
    const fallback = head ? [[head.start, head.end]] : [];
    return {groups:fallback, words:fallback};
  }

  function sentence(text, { mode = "groups" } = {}, entry = {}) {
    if (mode === "starts") return entry.starts ??= starts(text);
    // Bound tagging work on pasted tables and unbroken machine-generated text.
    if (text.length > 2048 || !/[a-z]/i.test(text)) return [];
    try {
      entry.chunks ??= chunks(text);
      return mode === "words" ? entry.chunks.words : entry.chunks.groups;
    } catch {
      return [];
    }
  }

  function ranges(text, settings) {
    const result = [];
    for (const { segment, index } of sentences.segment(text)) {
      for (const [a,b] of sentence(segment, settings)) result.push([a + index, b + index]);
    }
    return result;
  }
  return Object.freeze({ ranges, sentence });
})();
