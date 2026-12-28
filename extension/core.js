// A classic script shared by the popup and Chrome's isolated content-script world.
globalThis.Boldlet = (() => {
  const defaults = Object.freeze({ enabled: true, strength: "balanced", shortWords: false });

  function settings(values = {}) {
    const { enabled, strength, shortWords } = values;
    return {
      enabled: typeof enabled === "boolean" ? enabled : defaults.enabled,
      strength: ["light", "balanced", "strong"].includes(strength) ? strength : defaults.strength,
      shortWords: typeof shortWords === "boolean" ? shortWords : defaults.shortWords,
    };
  }

  const { prefixes } = BoldletEmphasis;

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
