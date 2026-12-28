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

  async function classify(text, hint, detect) {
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
    if (!negative && positive) return true;
    return !negative && hint === "en" && words.length === 2 ? "pair" : false;
  }

  // A dictionary match can corroborate an ambiguous two-word phrase.
  // Switching hints should never require another call to the detector.
  const accepted = (result, pair) => result === true || (result === "pair" && pair);
  async function isEnglish(text, hint, detect, knownPair = false) {
    return accepted(await classify(text, hint, detect), knownPair);
  }

  // Keep both the number of concurrent detections and the amount of text
  // parsed before returning control to Chrome bounded on dense articles.
  const batchChars = 4096;
  const batchFull = (count, chars) => count >= 12 || chars >= batchChars;
  const yieldTask = () => globalThis.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0));

  async function analyze(text, hint, options, detect, cache, current) {
    const ranges = [], links = [];
    let mixed = false;
    if (hint !== "other" && /[a-z]/i.test(text)) {
      let nextBreak = batchChars;
      for (const { segment, index } of sentences.segment(text)) {
        if (index >= nextBreak) {
          await yieldTask();
          if (current && !current()) break;
          nextBreak = index + batchChars;
        }
        // Bounded, tab-local sentence work. Reuse the same parse for phrases
        // and heads. Never persist source text or send it to a service.
        const key = cache && segment.length <= 512 ? hint + ":" + segment : null;
        let entry = key && cache.get(key);
        if (!entry) {
          entry = {};
          if (key) {
            if (cache.size >= 2048) cache.delete(cache.keys().next().value);
            cache.set(key, entry);
          }
        }
        // Do not allocate a dictionary in an empty tab or for isolated UI
        // labels. Previously analysed sentences can reuse offsets alone.
        if (options.linking && !entry.joins && /[a-z][ \t\u00a0]+[a-z]/i.test(segment)) {
          if (!BoldletSpeech.ready) await BoldletSpeech.load();
          if (current && !current()) break;
          if (BoldletSpeech.ready) entry.joins = BoldletSpeech.ranges(segment);
        }
        const joins = options.linking && entry.joins ? entry.joins : [];
        entry.language ??= classify(segment, hint, detect);
        const english = accepted(await entry.language, joins.length > 0);
        if (current && !current()) break;
        if (!english) {
          if (/\p{L}/u.test(segment)) mixed = true;
          continue;
        }
        if (options.emphasis !== false) {
          for (const [a,b] of BoldletEmphasis.sentence(segment, options, entry)) ranges.push([a+index, b+index]);
        }
        for (const [a,b,sound] of joins) links.push([a+index, b+index, sound]);
      }
    }
    return mixed ? { ranges, links, mixed } : { ranges, links };
  }

  async function ranges(text, hint, options, detect) {
    return (await analyze(text, hint, options, detect)).ranges;
  }
  return Object.freeze({ languageOf, isEnglish, analyze, ranges, batchFull, yieldTask });
})();
