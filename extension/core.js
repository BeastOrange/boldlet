// The site, reader and page script share the same ink and speech cues.
globalThis.Boldlet = (() => {
  const defaults = Object.freeze({ enabled: true, mode: "groups", strength: "balanced", linking: false });
  const modes = Object.freeze(["groups", "words", "starts"]);
  const strokes = Object.freeze({ light: .012, balanced: .021, strong: .032 });
  const strengths = Object.freeze(Object.keys(strokes));
  const owned = new WeakSet();

  function settings(values = {}) {
    const { enabled, mode, strength, linking } = values;
    return {
      enabled: typeof enabled === "boolean" ? enabled : defaults.enabled,
      mode: modes.includes(mode) ? mode : defaults.mode,
      strength: strengths.includes(strength) ? strength : defaults.strength,
      linking: linking === true,
    };
  }

  function describe(sound, zh) {
    if (sound.startsWith("-")) return zh ? `快读时，/${sound.slice(1)}/ 有时会省略。` :
      `In quick speech, /${sound.slice(1)}/ can drop out.`;
    if (/^[pbtdkɡ]$/.test(sound)) return zh ? `两个 /${sound}/ 连读，只释放一次。` :
      `Hold the two /${sound}/ sounds together and release once.`;
    return zh ? `两个 /${sound}/ 连起来，稍作延长。` : `Join the two /${sound}/ sounds and hold a little longer.`;
  }

  // A short line spanning the two spellings. Three CSS layers make a round
  // pen with no overlay, position measurements or extra text. Where the whole
  // join has descenders, lower the line instead of leaving fragments of ink.
  const blue = "#0a84ff";
  const cap = `radial-gradient(circle closest-side, ${blue} 82%, transparent 100%)`;
  const line = `all: unset !important; --b-pen: max(.095em, 1.5px);
    background: ${cap} left bottom/var(--b-pen) var(--b-pen) no-repeat,
    ${cap} right bottom/var(--b-pen) var(--b-pen) no-repeat,
    linear-gradient(${blue},${blue}) center bottom/calc(100% - var(--b-pen) + .5px) var(--b-pen) no-repeat !important;
    -webkit-box-decoration-break: clone !important; box-decoration-break: clone !important;`;

  function fragment(text, ranges, strength, links = [], zh = document.documentElement.lang === "zh-CN") {
    const result = document.createDocumentFragment();
    const stroke = strokes[strength] || strokes[defaults.strength];
    let offset = 0, index = 0;
    // Sweep both ordered sets once. A speech join may straddle any emphasis
    // boundary, including the middle of a bold word.
    function appendUntil(parent, limit) {
      while (offset < limit) {
        const range = ranges[index];
        if (!range || offset < range[0]) {
          const next = range ? Math.min(range[0], limit) : limit;
          parent.append(text.slice(offset, next));
          offset = next;
        } else {
          const next = Math.min(range[1], limit);
          const accent = document.createElement("span");
          accent.dataset.boldletInk = "";
          accent.style.cssText = "all: unset !important; -webkit-text-stroke: " + stroke + "em currentColor !important";
          accent.textContent = text.slice(offset, next);
          owned.add(accent);
          parent.append(accent);
          offset = next;
          if (offset === range[1]) index++;
        }
      }
    }
    for (const [a,b,sound] of links) {
      appendUntil(result, a);
      const join = document.createElement("span");
      join.dataset.boldletSound = sound;
      join.title = describe(sound, zh);
      const depth = /[gjpqy]/.test(text.slice(a,b)) ? ".17em" : ".045em";
      join.style.cssText = line + "padding-bottom:" + depth + " !important";
      owned.add(join);
      appendUntil(join, b);
      result.append(join);
    }
    appendUntil(result, text.length);
    return result;
  }

  function reweight(root, strength) {
    const width = (strokes[strength] || strokes.balanced) + "em";
    for (const node of root.querySelectorAll("[data-boldlet-ink]")) {
      if (owned.has(node)) node.style.setProperty("-webkit-text-stroke-width", width, "important");
    }
  }

  function relabel(root, zh) {
    for (const node of root.querySelectorAll("[data-boldlet-sound]")) {
      if (owned.has(node)) node.title = describe(node.dataset.boldletSound, zh);
    }
  }

  return Object.freeze({ defaults, modes, strengths, settings, fragment, reweight, relabel });
})();
