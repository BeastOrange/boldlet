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
  function underline(depth) {
    const line = `all: unset !important;
      background: ${cap} left bottom/${pen} ${pen} no-repeat,
      ${cap} right bottom/${pen} ${pen} no-repeat,
      linear-gradient(${blue},${blue}) left calc(${pen}/2 - .25px) bottom/calc(100% - ${pen} + .5px) ${pen} no-repeat !important;
      -webkit-box-decoration-break: clone !important; box-decoration-break: clone !important;
      padding-bottom: ${depth} !important;`;
    const start = line + `background-position-x: 0%, 0%, calc(${pen}/2 - .25px) !important;
      background-size: 0px ${pen}, 0px ${pen}, 0px ${pen} !important;`;
    const motion = "transition: background-size 220ms ease-out, background-position-x 220ms ease-out !important;";
    return {line, start, draw:line + motion, erase:start + motion};
  }
  const normal = underline(".045em"), low = underline(".17em");
  const maxMoving = 48;
  const quiet = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const lines = new WeakMap();
  const closing = new WeakMap();
  let observer;
  const canDraw = () => !document.hidden && !quiet?.matches && !!globalThis.IntersectionObserver;

  // On a long document, ask once about whole paragraphs while the dictionary
  // is loading. Most marks can then be created in their final state.
  function inView(nodes) {
    if (!canDraw()) return;
    // Even a handful of paragraphs can contain thousands of word joins.
    if ((nodes.size ?? nodes.length) <= 1) return () => true;
    const visible = new WeakSet();
    let ready = false;
    const blocks = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) visible.add(entry.target);
      ready = true;
      blocks.disconnect();
    });
    for (const node of nodes) blocks.observe(node.nodeType === Node.TEXT_NODE ? node.parentElement : node);
    return parent => !ready || visible.has(parent);
  }
  function moveLines(marks, phase) {
    for (const mark of marks) mark.setAttribute("style",lines.get(mark)[phase]);
    // Read once after all writes. The stroke and its end cap are separate
    // transitions and can settle on different frames, in either order.
    const jobs = marks.flatMap(mark => mark.getAnimations().filter(a =>
      a.transitionProperty === "background-size" || a.transitionProperty === "background-position-x"
    ).map(a => a.finished));
    return Promise.allSettled(jobs);
  }
  function drawLines(marks) {
    if (!marks.length) return;
    moveLines(marks,"draw").then(() => {
      // Avoid an unintended transition on subsequent font size edits.
      for (const mark of marks) {
        const style = lines.get(mark);
        if (mark.getAttribute("style") === style.draw) mark.setAttribute("style",style.line);
      }
    });
  }
  function showLines(entries) {
    const moving = [];
    for (const {target, isIntersecting} of entries) {
      observer.unobserve(target);
      const style = lines.get(target);
      if (!style || !target.isConnected || target.getAttribute("style") !== style.start) continue;
      if (isIntersecting && canDraw() && moving.length < maxMoving) moving.push(target);
      else target.setAttribute("style",style.line);
    }
    drawLines(moving);
  }

  function keepLines(root) {
    const reverse = closing.get(root);
    if (!reverse) return false;
    reverse();
    return true;
  }

  // Keep all text and emphasis in place during the exit. A second click
  // reverses the same transitions from their current position in the browser.
  function hideLines(root, commit) {
    if (closing.has(root)) return;
    if (!canDraw()) return commit();
    const marks = [...root.querySelectorAll("[data-boldlet-sound]")].filter(el => lines.has(el));
    if (!marks.length) return commit();
    const moving = [];
    const reverse = () => finish(true);
    const finish = restore => {
      if (closing.get(root) !== reverse) return;
      closing.delete(root);
      clearTimeout(timeout);
      visible.disconnect();
      if (!restore) return commit();
      drawLines(moving.filter(mark => mark.isConnected));
    };
    const visible = new IntersectionObserver(entries => {
      visible.disconnect();
      if (closing.get(root) !== reverse) return;
      if (!canDraw()) return finish(false);
      for (const {target,isIntersecting} of entries) {
        if (!isIntersecting || !target.isConnected) continue;
        observer?.unobserve(target);
        moving.push(target);
        if (moving.length === maxMoving) break;
      }
      moveLines(moving,"erase").then(() => finish(false));
    });
    // A tab can become hidden before delivering intersections or finishing.
    const timeout = setTimeout(() => finish(false), 360);
    closing.set(root,reverse);
    for (const mark of marks) visible.observe(mark);
  }

  // Keep the three weights and two line depths shareable in Blink's style
  // cache. Per-element CSSOM edits would expand "all" for every single mark.
  const templates = new Map();
  // A host wrapper supplies a local tone only for suitable article text.
  const inkBase = globalThis.BoldletUI ? "" : "all: unset !important; color: var(--boldlet-mark, inherit) !important; ";
  const inkStyle = width => inkBase + "-webkit-text-stroke: " + width + "em currentColor !important";
  function createMark(key) {
    let template = templates.get(key);
    if (!template) {
      template = document.createElement("span");
      if (typeof key === "number") {
        template.dataset.boldletInk = "";
        template.setAttribute("style", inkStyle(key));
      } else {
        template.setAttribute("style", key);
      }
      templates.set(key, template);
    }
    const node = template.cloneNode(false);
    owned.add(node);
    return node;
  }

  function fragment(text, ranges, strength, links = [], zh = document.documentElement.lang === "zh-CN", reveal = false) {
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
    // Only an activation draws the pen. Sample visibility once after layout,
    // never poll scroll position or read a rectangle for every word.
    const draw = links.length && reveal && canDraw();
    for (const [a,b,sound] of links) {
      appendUntil(result, a);
      const style = /[gjpqy]/.test(text.slice(a,b)) ? low : normal;
      const join = createMark(draw ? style.start : style.line);
      lines.set(join,style);
      if (draw) {
        observer ??= new IntersectionObserver(showLines);
        observer.observe(join);
      }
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

  return Object.freeze({ defaults, modes, strengths, settings, fragment, reweight, relabel, inView, hideLines, keepLines });
})();
