// Decide which words deserve a cue separately from where that cue should end.
globalThis.BoldletEmphasis = (() => {
  const quiet = new Set((
    "a an the and but nor for or yet so as at by from in of on to up with into over " +
    "under after before about than through between out off like this that these those " +
    "he she it i we you they me him her them us my your its his our their who whom " +
    "which what when where why how there here then very just even only also more most " +
    "are is am be been being was were do does did have has had may can will would " +
    "could should shall might must not if while because each every some any all both " +
    "one two first other such much many still well"
  ).split(" "));
  // Never split a common grapheme just to reach a length target.
  const clusters = /igh|eigh|ough|augh|tch|dge|sch|ph|sh|ch|th|wh|qu|ck|ng|ee|oo|ea|ai|ay|oa|ou|ow|oi|oy|au|aw|ie|ue|ei/gi;
  const tokens = /(?:https?:\/\/|ftp:\/\/|www\.)[^\s<>"“”]+|[\p{L}\p{M}\p{N}_@#$]+(?:[.’'+-][\p{L}\p{M}\p{N}_@#$]+)*/giu;
  const lexical = /^[a-zA-Z]+(?:['’][a-zA-Z]+)*(?:-[a-zA-Z]+(?:['’][a-zA-Z]+)*)*$/;

  function cue(word) {
    const n = word.length;
    if (n <= 3) return { end: n, quality: 0 };
    const blocked = new Set();
    for (const group of word.matchAll(clusters)) {
      for (let j = 1; j < group[0].length; j++) blocked.add(group.index + j);
    }
    // TeX break points are spelling hints, not a pronunciation dictionary.
    // Prefer a compact first unit, with room for a second unit after re-/un-.
    const points = [];
    let cursor = 0;
    for (const part of englishBreaks(word).split("|")) {
      cursor += part.length;
      if (cursor >= 2 && cursor <= 6 && cursor <= n - 2 && !blocked.has(cursor)) points.push(cursor);
    }
    if (points.length) {
      const end = points[0] === 2 && points[1] <= 5 ? points[1] : points[0];
      return { end, quality: 3 };
    }
    const suffix = word.match(/(?:ing|less|ness|ful|ment|ers?|ed|ly|able|ish|est)$/);
    if (suffix && suffix.index >= 3 && suffix.index <= 7 && !blocked.has(suffix.index)) {
      return { end: suffix.index, quality: 2 };
    }
    // On unhyphenated words, keep a vowel team intact. Prefer a consonant
    // onset over a near-complete word, and decline ambiguous cuts.
    const vowel = /[aeiouy]+/.exec(word);
    if (!vowel) return;
    const after = vowel.index + vowel[0].length;
    if (n === 4 && after > 2 && vowel.index === 1) return { end: n, quality: 0 };
    for (const end of [after, vowel.index]) {
      if (end >= 1 && end <= 4 && end <= n - 2 && !blocked.has(end)) return { end, quality: 1 };
    }
  }

  function prefixes(text, { strength = "balanced", shortWords = false } = {}) {
    const candidates = [];
    const seen = new Set();
    let position = 0;
    let phrase = 0;
    let last = 0;
    for (const match of text.matchAll(tokens)) {
      if (/[.!?;:,—\n]/.test(text.slice(last, match.index))) {
        phrase++;
        seen.clear();
      }
      last = match.index + match[0].length;
      if (!lexical.test(match[0])) continue;
      let start = match.index;
      for (const part of match[0].split("-")) {
        const stem = part.split(/['’]/, 1)[0];
        const word = stem.toLowerCase();
        const index = start;
        start += part.length + 1;
        position++;
        if (word.length > 48 || word.length < 2 || (!shortWords && word.length < 4) ||
            quiet.has(word) || /^[A-Z]+$|[a-z][A-Z]/.test(stem)) continue;
        const point = cue(word);
        if (!point) continue;
        const repeat = seen.has(word);
        seen.add(word);
        const score = point.quality * 2 + Math.min(9, word.length) - (repeat ? 8 : 0);
        candidates.push({ index, end: index + point.end, position, phrase, score, repeat });
      }
    }

    // Rank within a phrase. The three settings add cues monotonically, without
    // changing the cut inside a previously emphasized word.
    const chosen = new Set();
    const occupied = new Set();
    candidates.sort((a, b) => b.score - a.score || a.index - b.index);
    for (const level of ["light", "balanced", "strong"]) {
      const gap = level === "light" ? 3 : level === "balanced" ? 1 : 0;
      for (const item of candidates) {
        if (chosen.has(item)) continue;
        if (level === "light" && item.score < 12) continue;
        if (level !== "strong" && item.repeat) continue;
        let crowded = false;
        for (let i = -gap; i <= gap; i++) {
          if (occupied.has(item.phrase + "/" + (item.position + i))) crowded = true;
        }
        if (crowded) continue;
        chosen.add(item);
        occupied.add(item.phrase + "/" + item.position);
      }
      if (level === strength) break;
    }
    return [...chosen].sort((a, b) => a.index - b.index).map(item => [item.index, item.end]);
  }

  return { prefixes };
})();
