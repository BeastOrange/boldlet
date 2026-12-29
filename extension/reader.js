globalThis.createBoldletReader = (settings, detectLanguage, cache = new Map()) => {
  const marker = "data-boldlet";
  const skip = [
    "head", "script", "style", "noscript", "template", "canvas", "svg", "math",
    "b", "strong", "h1", "h2", "h3", "h4", "h5", "h6", "[role=heading]",
    "pre", "code", "kbd", "samp", "var", "textarea", "input", "button", "select",
    "option", "form", "label", "nav", "menu", "audio", "video", "iframe",
    "object", "embed", "[contenteditable]:not([contenteditable=false i])",
    "[role=textbox]", "[role=button]", "[role=menu]", "[role=navigation]",
    "[hidden]", "[inert]", "[aria-hidden=true]", "[translate=no]", "[data-boldlet]",
  ].join(",");
  const waiting = new Set();
  const parts = new WeakMap();
  const internalWrites = new WeakSet();
  const ink = createBoldletPageInk(settings.contrast);
  let running = true;
  let busy = false;
  let reveal, changing;
  let revision = 0;
  let timer;

  function eligible(node) {
    const parent = node.parentElement;
    return !parts.has(node) && node.isConnected && parent instanceof HTMLElement && !parent.isContentEditable &&
      document.designMode !== "on" && !parent.closest(skip);
  }

  function collect(root, restyle = false) {
    if (!root.isConnected) return;
    if (root.nodeType === Node.TEXT_NODE) {
      if (/[a-z]/i.test(root.data) && eligible(root)) waiting.add(root);
      return;
    }
    if (!(root instanceof HTMLElement) || root.closest(skip)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.TEXT_NODE) {
          // An original Text node may now hold only punctuation. It still
          // represents the whole run, including the two adjacent wrappers.
          const group = parts.get(node);
          if (group) return restyle && (settings.linking || group.speech || group.mode !== settings.mode)
            ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
          return /[a-z]/i.test(node.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        }
        return node.matches(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
      },
    });
    while (walker.nextNode()) waiting.add(walker.currentNode);
  }

  function span(text, ranges, links, wrapper, draw) {
    const fragment = Boldlet.fragment(text, ranges, settings.strength, links, settings.zh, draw);
    if (wrapper) {
      // One childList record. Never expose an empty wrapper to layout or
      // let our own observer mistake this swap for a site edit.
      internalWrites.add(wrapper);
      Boldlet.replaceInk(wrapper, fragment, changing?.has(wrapper));
      return wrapper;
    }
    wrapper = document.createElement("span");
    wrapper.setAttribute(marker, "");
    wrapper.append(fragment);
    return wrapper;
  }

  function wrap(anchor, text, ranges, links, ramp, mixed, previous) {
    // Keep a nonempty gap in the site's original Text node. Prefer trailing
    // punctuation or a space so the last ordinary words also get the tone.
    let start = 0, end = 0;
    const last = Math.max(ranges.at(-1)?.[1] ?? 0, links.at(-1)?.[1] ?? 0);
    if (last < text.length && /[\s.,!?;:…’”)]/.test(text.at(-1))) {
      start = text.length-1;
      end = text.length;
    } else {
      let covered = 0;
      let space = -1;
      const ordered = links.length ? [...ranges, ...links].sort((a,b) => a[0]-b[0]) : ranges;
      for (const [a,b] of [...ordered,[text.length,text.length]]) {
        if (a > covered) {
          start = covered; end = a;
          const gap = text.slice(start,end).search(/\s/);
          if (gap >= 0) space = start + gap;
        }
        covered = Math.max(covered, b);
      }
      if (!end) {
        if (links.length && ranges.length) return wrap(anchor, text, [], links, ramp, mixed, previous);
        if (previous) unwrap(anchor);
        return;
      }
      if (space >= 0) { start = space; end = space+1; }
    }
    const before = marks => end === text.length ? marks : marks.filter(mark => mark[1] <= start);
    const after = marks => marks.filter(([a]) => a >= end).map(([a,b,code]) => [a-end,b-end,code]);
    const draw = links.length && reveal?.(anchor.parentElement);
    const left = start ? span(text.slice(0,start),before(ranges),before(links),previous?.left,draw) : null;
    const right = end < text.length ? span(text.slice(end),after(ranges),after(links),previous?.right,draw) : null;
    const group = previous || { anchor, text };
    if (previous) {
      for (const old of [previous.left,previous.right]) {
        if (old && old !== left && old !== right) {
          parts.delete(old);
          old.remove();
        }
      }
      if (left !== previous.left || right !== previous.right) group.css = undefined;
    }
    Object.assign(group, {left, right, run:text.slice(start,end), ramp, mixed,
      mode:settings.mode, speech:links.length > 0});
    ink.add(group);
    for (const part of [anchor, left, right]) if (part) parts.set(part, group);
    if (anchor.data !== group.run) {
      internalWrites.add(anchor);
      anchor.data = group.run;
    }
    if (left && !left.isConnected) anchor.before(left);
    if (right && !right.isConnected) anchor.after(right);
  }

  function unwrap(part, keepText = true) {
    const group = parts.get(part);
    if (!group) return; // Never touch a page's own similarly named element.
    const { anchor, left, right, run } = group;
    ink.remove(group);
    for (const node of [anchor, left, right]) if (node) parts.delete(node);
    if (keepText) {
      // appendData() targets the original Text object. Its continuation belongs
      // after the last formatted word, even when that word was bold in full.
      const extra = anchor.data.startsWith(run) ? anchor.data.slice(run.length) : "";
      const middle = extra ? run : anchor.data;
      anchor.data = (left?.textContent ?? "") + middle + (right?.textContent ?? "") + extra;
    }
    left?.remove();
    right?.remove();
  }

  function restore(root) {
    if (parts.has(root)) unwrap(root);
    for (const wrapper of root.querySelectorAll?.("[data-boldlet]") ?? []) unwrap(wrapper);
  }

  // Limit outstanding language checks and yield between chunks on long pages.
  async function drain(version) {
    const current = () => running && version === revision;
    if (!current()) return;
    const batch = [];
    let chars = 0;
    for (const node of waiting) {
      waiting.delete(node);
      const previous = parts.get(node);
      if (!node.isConnected || (!previous && (!node.data || !eligible(node)))) continue;
      const text = previous?.text ?? node.data;
      batch.push({node, text, previous});
      chars += text.length;
      if (BoldletLanguage.batchFull(batch.length, chars)) break;
    }
    const results = await Promise.all(batch.map(async ({node, text, previous}) => {
      const hint = BoldletLanguage.languageOf(node.parentElement);
      const {ranges, links, mixed} = await BoldletLanguage.analyze(text, hint, settings, detectLanguage, cache, current);
      return {node, text, hint, ranges, links, previous, mixed: mixed || !ranges.length || /(?!\p{Script=Latin})\p{L}/u.test(text)};
    }));
    if (!current()) return;
    // Read styles together, before inserting anything. Splitting an anonymous
    // flex or grid item would change the page's layout.
    const sample = ink.sample();
    const ready = results.filter(item => {
      const {node, text, hint, ranges, links, previous} = item;
      if (previous) {
        if (parts.get(node) !== previous || !node.isConnected || node.data !== previous.run ||
            hint !== BoldletLanguage.languageOf(node.parentElement)) return false;
        if (!previous.speech && !links.length && previous.mode === settings.mode) return false;
        item.ramp = item.mixed === previous.mixed ? previous.ramp : !item.mixed && sample(node.parentElement);
        return true;
      }
      if ((!ranges.length && !links.length) || node.data !== text || !eligible(node) ||
          hint !== BoldletLanguage.languageOf(node.parentElement)) return false;
      const style = getComputedStyle(node.parentElement);
      if (/flex|grid/.test(style.display)) return false;
      if (!item.mixed) item.ramp = sample(node.parentElement,style);
      return true;
    });
    for (const {node,text,ranges,links,ramp,mixed,previous} of ready) {
      if (ranges.length || links.length) wrap(node, text, ranges, links, ramp, mixed, previous);
      else unwrap(node);
    }
    if (!waiting.size) reveal = changing = undefined;
    busy = false;
    schedule();
  }

  function schedule() {
    if (running && waiting.size && !busy) {
      busy = true;
      // A new browser task yields to input without the nested timer clamp.
      const version = revision;
      if (globalThis.scheduler?.postTask) scheduler.postTask(() => drain(version));
      else timer = setTimeout(() => drain(version), 0);
    }
  }

  function onChanges(records) {
    for (const record of records) {
      const target = record.target;
      if (record.type === "childList" && Boldlet.inkCleanup(record)) continue;
      if (record.type !== "attributes" && internalWrites.delete(target)) continue;
      if (record.type === "attributes") {
        restore(target);
        collect(target);
        continue;
      }
      const element = target.nodeType === Node.TEXT_NODE ? target.parentElement : target;
      const owner = element?.closest("[data-boldlet]");
      if (owner && parts.has(owner)) {
        // A site edited the visible copy. Preserve its latest text.
        unwrap(owner);
        continue;
      }
      if (record.type === "characterData") {
        const group = parts.get(target);
        if (group) unwrap(target, target.data.length > group.run.length && target.data.startsWith(group.run));
        collect(target);
        continue;
      }
      for (const node of record.removedNodes) {
        if (parts.has(node)) unwrap(node, node.nodeType === Node.TEXT_NODE);
        else if (node.nodeType === Node.ELEMENT_NODE) restore(node);
      }
      for (const node of record.addedNodes) {
        if (!parts.has(node)) collect(node);
      }
    }
    schedule();
  }

  const observer = new MutationObserver(onChanges);
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
    attributeFilter: ["lang", "contenteditable", "hidden", "inert", "aria-hidden", "translate", "role"],
  });
  collect(document.body);
  if (settings.linking) reveal = Boldlet.inView(waiting);
  schedule();

  function stop() {
    running = false;
    ink.destroy();
    clearTimeout(timer);
    observer.disconnect();
    waiting.clear();
    restore(document);
  }
  stop.contrast = ink.set;
  stop.restyle = (mode, linking) => {
    // Keep the existing ink, site anchors, palettes and observers alive
    // while the next pass waits for language detection or the dictionary.
    const activate = linking && !settings.linking;
    changing = mode !== settings.mode ? Boldlet.inkView(document.querySelectorAll("[data-boldlet='']")) : undefined;
    settings.mode = mode;
    settings.linking = linking;
    revision++;
    busy = false;
    waiting.clear();
    collect(document.body, true);
    reveal = activate ? Boldlet.inView(waiting) : undefined;
    schedule();
  };
  return stop;
};
