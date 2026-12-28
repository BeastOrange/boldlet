globalThis.createBoldletReader = (settings, detectLanguage, cache = new Map(), onArticle) => {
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
  let timer;
  let passages = 0, announced;

  function eligible(node) {
    const parent = node.parentElement;
    return !parts.has(node) && node.isConnected && parent instanceof HTMLElement && !parent.isContentEditable &&
      document.designMode !== "on" && !parent.closest(skip);
  }

  function collect(root) {
    if (!root.isConnected) return;
    if (root.nodeType === Node.TEXT_NODE) {
      if (/[a-z]/i.test(root.data) && eligible(root)) waiting.add(root);
      return;
    }
    if (!(root instanceof HTMLElement) || root.closest(skip)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.TEXT_NODE) {
          return /[a-z]/i.test(node.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        }
        return node.matches(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
      },
    });
    while (walker.nextNode()) waiting.add(walker.currentNode);
  }

  function span(text, ranges, links) {
    const wrapper = document.createElement("span");
    wrapper.setAttribute(marker, "");
    wrapper.append(Boldlet.fragment(text, ranges, settings.strength, links, settings.zh));
    return wrapper;
  }

  function wrap(anchor, ranges, links, ramp, mixed) {
    // Keep a nonempty gap in the site's original Text node. Prefer trailing
    // punctuation or a space so the last ordinary words also get the tone.
    const text = anchor.data;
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
      if (!end) return links.length && ranges.length ? wrap(anchor, [], links, ramp, mixed) : undefined;
      if (space >= 0) { start = space; end = space+1; }
    }
    const before = marks => end === text.length ? marks : marks.filter(mark => mark[1] <= start);
    const after = marks => marks.filter(([a]) => a >= end).map(([a,b,code]) => [a-end,b-end,code]);
    const left = start ? span(text.slice(0,start),before(ranges),before(links)) : null;
    const right = end < text.length ? span(text.slice(end),after(ranges),after(links)) : null;
    // Reuse the text already accepted by the English filter. Isolated
    // labels and short UI strings should never summon a floating button.
    const prose = onArticle && text.length >= 32 &&
      !!anchor.parentElement.closest("p,article,main,blockquote,[role=main]");
    if (prose) passages++;
    const group = { anchor, left, right, run: text.slice(start, end), prose, ramp, mixed };
    ink.add(group);
    for (const part of [anchor, left, right]) if (part) parts.set(part, group);
    internalWrites.add(anchor);
    anchor.data = group.run;
    if (left) anchor.before(left);
    if (right) anchor.after(right);
  }

  function unwrap(part, keepText = true) {
    const group = parts.get(part);
    if (!group) return; // Never touch a page's own similarly named element.
    const { anchor, left, right, run } = group;
    ink.remove(group);
    if (group.prose) passages--;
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
  const current = () => running;
  async function drain() {
    const batch = [];
    let chars = 0;
    for (const node of waiting) {
      waiting.delete(node);
      if (!node.data || !eligible(node)) continue;
      batch.push(node);
      chars += node.length;
      if (BoldletLanguage.batchFull(batch.length, chars)) break;
    }
    const results = await Promise.all(batch.map(async (node) => {
      const text = node.data;
      const hint = BoldletLanguage.languageOf(node.parentElement);
      const {ranges, links, mixed} = await BoldletLanguage.analyze(text, hint, settings, detectLanguage, cache, current);
      return {node, text, hint, ranges, links, mixed: mixed || !ranges.length || /(?!\p{Script=Latin})\p{L}/u.test(text)};
    }));
    if (!running) return;
    // Read styles together, before inserting anything. Splitting an anonymous
    // flex or grid item would change the page's layout.
    const sample = ink.sample();
    const ready = results.filter(item => {
      const {node, text, hint, ranges, links} = item;
      if ((!ranges.length && !links.length) || node.data !== text || !eligible(node) ||
          hint !== BoldletLanguage.languageOf(node.parentElement)) return false;
      const style = getComputedStyle(node.parentElement);
      if (/flex|grid/.test(style.display)) return false;
      if (!item.mixed) item.ramp = sample(node.parentElement,style);
      return true;
    });
    for (const {node,ranges,links,ramp,mixed} of ready) wrap(node, ranges, links, ramp, mixed);
    busy = false;
    schedule();
  }

  function schedule() {
    const present = passages > 0;
    if (present !== announced && (present || (!waiting.size && !busy))) {
      announced = present;
      onArticle?.(announced);
    }
    if (running && waiting.size && !busy) {
      busy = true;
      // A new browser task yields to input without the nested timer clamp.
      if (globalThis.scheduler?.postTask) scheduler.postTask(() => running && drain());
      else timer = setTimeout(drain, 0);
    }
  }

  function onChanges(records) {
    for (const record of records) {
      const target = record.target;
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
        if (internalWrites.delete(target)) continue;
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
  return stop;
};
