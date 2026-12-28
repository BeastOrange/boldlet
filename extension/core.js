// The site, reader and page script use the same controls and ink treatment.
globalThis.Boldlet = (() => {
  const defaults = Object.freeze({ enabled: true, mode: "groups", strength: "balanced" });
  const modes = Object.freeze(["groups", "words", "starts"]);
  const strokes = Object.freeze({ light: .012, balanced: .021, strong: .032 });
  const strengths = Object.freeze(Object.keys(strokes));

  function settings(values = {}) {
    const { enabled, mode, strength } = values;
    return {
      enabled: typeof enabled === "boolean" ? enabled : defaults.enabled,
      mode: modes.includes(mode) ? mode : defaults.mode,
      strength: strengths.includes(strength) ? strength : defaults.strength,
    };
  }

  function fragment(text, ranges, strength) {
    const result = document.createDocumentFragment();
    const stroke = strokes[strength] || strokes[defaults.strength];
    let offset = 0;
    for (const [start, end] of ranges) {
      if (offset < start) result.append(text.slice(offset, start));
      const accent = document.createElement("span");
      // Optically reinforce the existing outlines. Switching between static
      // regular and bold faces would also change advances and line breaks.
      accent.style.cssText = "all: unset !important; -webkit-text-stroke: " + stroke + "em currentColor !important";
      accent.textContent = text.slice(start, end);
      result.append(accent);
      offset = end;
    }
    if (offset < text.length) result.append(text.slice(offset));
    return result;
  }

  return Object.freeze({ defaults, modes, strengths, settings, fragment });
})();
