// The site, reader and page script share the same ink and speech cues.
globalThis.Boldlet = (() => {
  const defaults = Object.freeze({ enabled: true, mode: "groups", strength: "balanced", linking: false });
  const modes = Object.freeze(["groups", "words", "starts"]);
  const strokes = Object.freeze({ light: .014, balanced: .027, strong: .038 });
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
  const pen = "max(.095em, 1.5px)";
  const cap = `radial-gradient(circle closest-side, ${blue} 82%, transparent 100%)`;
  const line = `all: unset !important;
    background: ${cap} left bottom/${pen} ${pen} no-repeat,
    ${cap} right bottom/${pen} ${pen} no-repeat,
    linear-gradient(${blue},${blue}) center bottom/calc(100% - ${pen} + .5px) ${pen} no-repeat !important;
    -webkit-box-decoration-break: clone !important; box-decoration-break: clone !important;`;

  // Keep the three weights and two line depths shareable in Blink's style
  // cache. Per-element CSSOM edits would expand "all" for every single mark.
  const templates = new Map();
  // The reader owns its text palette. In host pages, preserve the site's
  // current color (including links, selection and arbitrary dark themes).
  const inkBase = globalThis.BoldletUI ? "" : "all: unset !important; ";
  const inkStyle = width => inkBase + "-webkit-text-stroke: " + width + "em currentColor !important";
  function createMark(key) {
    let template = templates.get(key);
    if (!template) {
      template = document.createElement("span");
      if (typeof key === "number") {
        template.dataset.boldletInk = "";
        template.setAttribute("style", inkStyle(key));
      } else {
        template.setAttribute("style", line + "padding-bottom:" + key + " !important");
      }
      templates.set(key, template);
    }
    const node = template.cloneNode(false);
    owned.add(node);
    return node;
  }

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
          const accent = createMark(stroke);
          accent.textContent = text.slice(offset, next);
          parent.append(accent);
          offset = next;
          if (offset === range[1]) index++;
        }
      }
    }
    for (const [a,b,sound] of links) {
      appendUntil(result, a);
      const join = createMark(/[gjpqy]/.test(text.slice(a,b)) ? ".17em" : ".045em");
      join.dataset.boldletSound = sound;
      join.title = describe(sound, zh);
      appendUntil(join, b);
      result.append(join);
    }
    appendUntil(result, text.length);
    return result;
  }

  function reweight(root, strength) {
    const style = inkStyle(strokes[strength] || strokes.balanced);
    for (const node of root.querySelectorAll("[data-boldlet-ink]")) {
      if (owned.has(node)) node.setAttribute("style", style);
    }
  }

  function relabel(root, zh) {
    for (const node of root.querySelectorAll("[data-boldlet-sound]")) {
      if (owned.has(node)) node.title = describe(node.dataset.boldletSound, zh);
    }
  }

  return Object.freeze({ defaults, modes, strengths, settings, fragment, reweight, relabel });
})();
