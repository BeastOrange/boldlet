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

  // Blink switches -webkit-text-stroke-width discretely. Animate a number instead
  // and let the browser interpolate both the stroke and the local ink colour.
  const progress = "--boldlet-ink-progress";
  const still = globalThis.matchMedia?.("(prefers-reduced-motion: reduce), (forced-colors: active)");
  const maxMovingInk = 96;
  const moving = new Map();
  const temporary = new WeakSet();
  const plain = [0,0];
  let registered;
  function allowInkMotion() {
    if (document.hidden || still?.matches || !globalThis.CSS?.registerProperty) return false;
    if (registered === undefined) {
      try {
        CSS.registerProperty({name:progress, syntax:"<number>", initialValue:"1", inherits:false});
        registered = true;
      } catch { registered = false; }
    }
    return registered;
  }

  // A single paragraph can fill several screens. Locate the two visible edges
  // by binary search, then check membership without measuring individual words.
  function clippedText(block, box) {
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) if (/\S/.test(walker.currentNode.data)) nodes.push(walker.currentNode);
    const area = document.createRange();
    function edge(above, text) {
      let lo = 0, hi = text ? text.length : nodes.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (text) {
          area.setStart(text,mid);
          area.setEnd(text,mid+1);
        } else area.selectNodeContents(nodes[mid]);
        const rect = area.getBoundingClientRect();
        if (above ? rect.bottom <= 0 : rect.top < innerHeight) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    }
    const start = box.top < 0 ? edge(true) : 0;
    const end = box.bottom > innerHeight ? edge(false) : nodes.length;
    if (start >= end) return;
    // A run of plain text can wrap onto the next screen. Refine just the
    // boundary nodes, or new word starts there would be counted as visible.
    const first = nodes[start], last = nodes[end-1];
    const from = box.top < 0 ? edge(true,first) : 0;
    const to = box.bottom > innerHeight ? edge(false,last) : last.length;
    area.setStart(first,from);
    area.setEnd(last,to);
    return area;
  }

  // Read all geometry before the first write, never during a frame.
  function inkView(blocks) {
    if (!allowInkMotion()) return;
    const visible = new WeakMap();
    for (const node of moving.keys()) if (!node.isConnected) settle(node);
    for (const block of blocks) {
      const box = block.getBoundingClientRect();
      if (box.bottom <= 0 || box.top >= innerHeight || box.right <= 0 || box.left >= innerWidth) continue;
      const full = box.top >= 0 && box.bottom <= innerHeight;
      visible.set(block, full ? true : clippedText(block, box));
    }
    return (block, node=block, start, count) => {
      const area = visible.get(block);
      if (area === true) return true;
      return area?.intersectsNode(node) && (node !== area.startContainer || start+count > area.startOffset) &&
        (node !== area.endContainer || start < area.endOffset);
    };
  }

  // A dense viewport may exceed the animation budget. Spread that budget
  // across the visible lines so the lower half of a long paragraph moves too.
  function limited(items) {
    const count = maxMovingInk - moving.size;
    if (items.length <= count) return items;
    return Array.from({length:count}, (_,i) => items[Math.floor((i + .5) * items.length / count)]);
  }

  function level(node) {
    const run = moving.get(node);
    if (run) {
      const t = run.animation.effect.getComputedTiming().progress ?? 1;
      return run.from.map((value,i) => value + (run.to[i]-value)*t);
    }
    return owned.has(node) && node.hasAttribute("data-boldlet-ink")
      ? [parseFloat(node.style.webkitTextStrokeWidth) || 0,1] : plain;
  }
  function settle(node) {
    const run = moving.get(node);
    if (!run) return;
    moving.delete(node);
    run.animation.cancel();
    if (!node.isConnected) return;
    if (temporary.has(node)) node.replaceWith(...node.childNodes);
    else node.setAttribute("style", inkStyle(run.to[0]));
  }
  function finishInk() {
    for (const node of moving.keys()) settle(node);
  }
  still?.addEventListener("change",finishInk);
  globalThis.document?.addEventListener("visibilitychange", () => { if (document.hidden) finishInk(); });

  const bodyColor = globalThis.BoldletUI ? "var(--reading-ink)" : "var(--boldlet-base,currentColor)";
  const markColor = globalThis.BoldletUI ? "var(--emphasis-ink)" : "var(--boldlet-mark,currentColor)";
  function tint(node, from, to) {
    moving.get(node)?.animation.cancel();
    const mix = (i,unit) => `calc(${from[i]}${unit} + ${to[i]-from[i]}${unit} * var(${progress}))`;
    const color = from[1] === to[1] ? markColor :
      `color-mix(in srgb, ${bodyColor}, ${markColor} calc(100% * ${mix(1,"")}))`;
    node.setAttribute("style", `all:unset!important;color:${color}!important;-webkit-text-stroke:${mix(0,"em")} currentColor!important`);
    const animation = node.animate({[progress]:["0","1"]}, {
      id:"boldlet-ink", duration:220, easing:"ease-out", fill:"both",
    });
    moving.set(node,{from,to,animation});
    animation.onfinish = animation.oncancel = () => {
      if (moving.get(node)?.animation === animation) settle(node);
    };
  }

  function reweight(root, strength) {
    const stroke = strokes[strength] || strokes.balanced;
    const style = inkStyle(stroke);
    const marks = [...root.querySelectorAll("[data-boldlet-ink]")].filter(node => owned.has(node));
    const block = node => node.closest("[data-boldlet],p,blockquote") || node.parentElement;
    const visible = allowInkMotion() ? inkView(new Set(marks.map(block))) : undefined;
    const retarget = new Map();
    for (const [node,run] of moving) {
      if (!root.contains(node)) continue;
      if (!visible?.(block(node),node)) settle(node);
      else if (run.to[1]) retarget.set(node,level(node));
    }
    if (visible) {
      const fresh = marks.filter(node => !moving.has(node) && visible(block(node),node));
      for (const node of limited(fresh)) retarget.set(node,level(node));
    }
    for (const [node,from] of retarget) tint(node,from,[stroke,1]);
    for (const node of marks) {
      if (!retarget.has(node)) node.setAttribute("style", style);
    }
  }

  // Only the letters crossing an emphasis boundary need to move. Walk both
  // copies by character offset, including splits made by pronunciation marks.
  function replaceInk(block, fragment, visible) {
    if (!visible?.(block) || !allowInkMotion() || block.textContent !== fragment.textContent) {
      block.replaceChildren(fragment);
      return;
    }
    const before = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const after = document.createTreeWalker(fragment, NodeFilter.SHOW_TEXT);
    const changes = [];
    let previous = before.nextNode(), start = 0;
    for (let text = after.nextNode(); text; text = after.nextNode()) {
      const to = level(text.parentNode);
      let offset = 0;
      while (offset < text.length && previous) {
        const from = level(previous.parentNode);
        const count = Math.min(text.length-offset, previous.length-start);
        if (count && (from[0] !== to[0] || from[1] !== to[1]) &&
            visible(block, previous, start, count) && /\S/.test(text.data.slice(offset, offset+count))) {
          changes.push({text,offset,count,from,to});
        }
        offset += count;
        start += count;
        if (start === previous.length) { previous = before.nextNode(); start = 0; }
      }
    }
    // Work backwards so that splitting one text node never shifts the next
    // offset. These spans carry no semantics and contain the actual text once.
    for (const node of moving.keys()) if (block.contains(node)) {
      moving.get(node).animation.cancel();
      moving.delete(node);
    }
    const jobs = limited(changes).reverse();
    for (const job of jobs) {
      const {text,offset,count} = job;
      if (job.to !== plain && count === text.length && text.parentNode.childNodes.length === 1) {
        job.node = text.parentNode;
        continue;
      }
      const part = offset ? text.splitText(offset) : text;
      if (part.length > count) part.splitText(count);
      const span = document.createElement("span");
      part.replaceWith(span);
      span.append(part);
      temporary.add(span);
      job.node = span;
    }
    block.replaceChildren(fragment);
    for (const job of jobs) tint(job.node,job.from,job.to);
  }

  function inkCleanup(record) {
    return record.removedNodes.length === 1 && record.addedNodes.length === 1 &&
      temporary.has(record.removedNodes[0]) && !record.removedNodes[0].hasChildNodes();
  }

  function relabel(root, zh) {
    for (const node of root.querySelectorAll("[data-boldlet-sound]")) {
      if (owned.has(node)) node.title = describe(node.dataset.boldletSound, zh);
    }
  }

  return Object.freeze({ defaults, modes, strengths, strokes, blue, settings, fragment, reweight, replaceInk, inkView, inkCleanup, relabel, inView, hideLines, keepLines });
})();
