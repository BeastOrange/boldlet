globalThis.BoldletLanguage = (() => {
  const sentences = new Intl.Segmenter("en", { granularity: "sentence" });
  // Chrome often reports an unrelated language with isReliable=false on a
  // short line. Use English function words and the nearest lang as context.
  const cues = new Set((
    "the this that these those and with from for into through over under about between " +
    "are is was were has have had will would should could can be been being if but not " +
    "what when where which why who how there here their they them he she his her our your " +
    "we you its it's don't doesn't of to by as or at than then each every more some " +
    "only out new first one other reading read book books words english world hello"
  ).split(" "));
  const foreign = new Set((
    "bonjour bonsoir monde merci avec dans une des les ceci est vous pour sur pas aux " +
    "hola mundo buenos como gracias que los las una del para por con esta este esto " +
    "der die das und ein eine ist nicht ich sie auf sich wir von zu guten tag hallo " +
    "ciao mondo gli della sono questa obrigado uma não com dos het een van dit " +
    "el la le il un en es et y"
  ).split(" "));

  function languageOf(element) {
    const language = element.closest("[lang]")?.getAttribute("lang").trim();
    if (!language || /^(und|mul)$/i.test(language)) return "unknown";
    return /^en(?:-|$)/i.test(language) ? "en" : "other";
  }

  async function isEnglish(text, hint, detect, knownPair = false) {
    if (hint === "other") return false;
    // Do not pass other scripts, numbers or punctuation to the classifier.
    const words = text.toLowerCase().match(/\p{Script=Latin}[\p{Script=Latin}\p{M}'’]*/gu);
    if (!words?.length) return false;
    let positive = 0;
    let negative = 0;
    for (const word of words) {
      if (cues.has(word)) positive++;
      if (foreign.has(word)) negative++;
    }
    // A product name or two acronyms in otherwise non-Latin prose are
    // insufficient evidence, even if the page template declares English.
    if (positive < 2 && /(?!\p{Script=Latin})\p{L}/u.test(text)) return false;
    if (negative && negative >= positive) return false;
    if (!negative && positive >= 2) return true;
    if (words.length === 1) return positive > 0 || hint === "en";
    let result;
    try {
      result = await detect(words.join(" ").slice(0, 1000));
    } catch {
      // Some Chromium derivatives lack the detector. Keep uncertain text plain.
    }
    const en = result?.languages.find(({ language }) => language === "en");
    if (result?.isReliable) return en?.percentage >= 80;
    if (en?.percentage >= 80 && (words.length >= 3 || hint === "en" || positive)) return true;
    return !negative && (positive > 0 || (knownPair && hint === "en" && words.length === 2));
  }

  async function analyze(text, hint, options, detect, cache) {
    const ranges = [], links = [];
    if (hint !== "other" && /[a-z]/i.test(text)) {
      for (const { segment, index } of sentences.segment(text)) {
        // Bounded, tab-local sentence work. Reuse the same parse for phrases
        // and heads. Never persist source text or send it to a service.
        const key = hint + ":" + segment;
        let entry = cache?.get(key);
        if (!entry) {
          entry = {};
          if (cache && segment.length <= 2048) {
            if (cache.size >= 768) cache.delete(cache.keys().next().value);
            cache.set(key, entry);
          }
        }
        const joins = options.linking ? (entry.joins ??= BoldletSpeech.ranges(segment)) : [];
        const field = joins.length ? "withJoin" : "english";
        entry[field] ??= isEnglish(segment, hint, detect, joins.length > 0);
        if (!await entry[field]) continue;
        if (options.emphasis !== false) {
          for (const [a,b] of BoldletEmphasis.sentence(segment, options, entry)) ranges.push([a+index, b+index]);
        }
        for (const [a,b,sound] of joins) links.push([a+index, b+index, sound]);
      }
    }
    return { ranges, links };
  }

  async function ranges(text, hint, options, detect) {
    return (await analyze(text, hint, options, detect)).ranges;
  }
  return Object.freeze({ languageOf, isEnglish, analyze, ranges });
})();
