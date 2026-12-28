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

  function fragment(text, ranges, weight = 700) {
    const result = document.createDocumentFragment();
    let offset = 0;
    for (const [start, end] of ranges) {
      if (offset < start) result.append(text.slice(offset, start));
      const prefix = document.createElement("span");
      // Preserve the surrounding type, links and line height, even on sites
      // with their own rules targeting spans. No extra semantic emphasis.
      prefix.style.cssText = "all: unset !important; font-weight: " + weight + " !important";
      prefix.textContent = text.slice(start, end);
      result.append(prefix);
      offset = end;
    }
    if (offset < text.length) result.append(text.slice(offset));
    return result;
  }

  const weight = strength => ({ light: 540, balanced: 600, strong: 700 })[strength] || 600;
  return Object.freeze({ defaults, settings, prefixes, fragment, weight });
})();
