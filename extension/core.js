// A classic script shared by the popup and Chrome's isolated content-script world.
globalThis.Boldlet = (() => {
  const defaults = Object.freeze({ enabled: true, portion: 50, shortWords: true });

  function settings(values = {}) {
    const { enabled, portion, shortWords } = values;
    return {
      enabled: typeof enabled === "boolean" ? enabled : defaults.enabled,
      portion: Number.isInteger(portion) && portion >= 30 && portion <= 70 && portion % 5 === 0
        ? portion : defaults.portion,
      shortWords: typeof shortWords === "boolean" ? shortWords : defaults.shortWords,
    };
  }

  // Consume identifiers, URLs and non-English spellings as units. Otherwise the
  // ASCII tail of “naïve”, for example, looks like a separate English word.
  const token = /(?:https?:\/\/|ftp:\/\/|www\.)[^\s<>"“”]+|[\p{L}\p{M}\p{N}_@#$]+(?:[.’'+-][\p{L}\p{M}\p{N}_@#$]+)*/giu;
  const word = /^[a-zA-Z]+(?:['’][a-zA-Z]+)*(?:-[a-zA-Z]+(?:['’][a-zA-Z]+)*)*$/;

  function prefixes(text, options = defaults) {
    const ranges = [];
    for (const match of text.matchAll(token)) {
      if (!word.test(match[0])) continue;
      let start = match.index;
      for (const part of match[0].split("-")) {
        const root = part.split(/['’]/, 1)[0];
        const count = root.length <= 3
          ? (options.shortWords ? root.length : 0)
          : Math.max(1, Math.floor(root.length * options.portion / 100));
        if (count) ranges.push([start, start + count]);
        start += part.length + 1;
      }
    }
    return ranges;
  }

  function fragment(text, ranges) {
    const result = document.createDocumentFragment();
    let offset = 0;
    for (const [start, end] of ranges) {
      if (offset < start) result.append(text.slice(offset, start));
      const prefix = document.createElement("span");
      // Preserve the surrounding type, links and line height, even on sites
      // with their own rules targeting spans. No extra semantic emphasis.
      prefix.style.cssText = "all: unset !important; font-weight: 700 !important";
      prefix.textContent = text.slice(start, end);
      result.append(prefix);
      offset = end;
    }
    if (offset < text.length) result.append(text.slice(offset));
    return result;
  }

  return Object.freeze({ defaults, settings, prefixes, fragment });
})();
