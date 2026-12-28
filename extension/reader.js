globalThis.createBoldletReader = (settings, detectLanguage) => {
  const marker = "data-boldlet";
  const skip = [
    "head", "script", "style", "noscript", "template", "canvas", "svg", "math",
    "pre", "code", "kbd", "samp", "var", "textarea", "input", "button", "select",
    "option", "form", "label", "nav", "menu", "audio", "video", "iframe",
    "object", "embed", "[contenteditable]:not([contenteditable=false i])",
    "[role=textbox]", "[role=button]", "[role=menu]", "[role=navigation]",
    "[hidden]", "[inert]", "[aria-hidden=true]", "[translate=no]", "[data-boldlet]",
  ].join(",");
  const waiting = new Set();
  const byAnchor = new WeakMap();
  const byWrapper = new WeakMap();
  const clearing = new WeakSet();
  let running = true;
  let busy = false;
  let timer;

  function eligible(node) {
    const parent = node.parentElement;
    return node.isConnected && parent instanceof HTMLElement && !parent.isContentEditable &&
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

  function wrap(anchor, ranges) {
    const wrapper = document.createElement("span");
    wrapper.setAttribute(marker, "");
    wrapper.style.cssText = "all: unset !important";
    wrapper.append(Boldlet.fragment(anchor.data, ranges));
    // Keep the page's Text node in place. Frameworks can still update or
    // remove that exact node while emphasis is active.
    byAnchor.set(anchor, wrapper);
    byWrapper.set(wrapper, anchor);
    clearing.add(anchor);
    anchor.data = "";
    anchor.after(wrapper);
  }

  function unwrap(wrapper, keepText = true) {
    const anchor = byWrapper.get(wrapper);
    if (!anchor) return; // Never touch a page's own similarly named element.
    byWrapper.delete(wrapper);
    byAnchor.delete(anchor);
    if (keepText && !anchor.data) anchor.data = wrapper.textContent;
    wrapper.remove();
  }

  function restore(root) {
    if (byWrapper.has(root)) unwrap(root);
    for (const wrapper of root.querySelectorAll?.("[data-boldlet]") ?? []) unwrap(wrapper);
  }

  // Limit outstanding language checks and yield between chunks on long pages.
  async function drain() {
    const batch = [];
    for (const node of waiting) {
      waiting.delete(node);
      if (node.data && eligible(node)) batch.push(node);
      if (batch.length === 48) break;
    }
    await Promise.all(batch.map(async (node) => {
      const text = node.data;
      const hint = BoldletLanguage.languageOf(node.parentElement);
      const ranges = await BoldletLanguage.ranges(text, hint, settings, detectLanguage);
      if (running && ranges.length && node.data === text && eligible(node) &&
          hint === BoldletLanguage.languageOf(node.parentElement)) wrap(node, ranges);
    }));
    busy = false;
    schedule();
  }

  function schedule() {
    if (running && waiting.size && !busy) {
      busy = true;
      timer = setTimeout(drain, 0);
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
      if (owner && byWrapper.has(owner)) {
        // A site edited the visible copy. Preserve its latest text.
        unwrap(owner);
        continue;
      }
      if (record.type === "characterData") {
        if (clearing.delete(target)) continue; // Our own write, even if the page edited it again.
        if (byAnchor.has(target)) unwrap(byAnchor.get(target), false);
        collect(target);
        continue;
      }
      for (const node of record.removedNodes) {
        if (byAnchor.has(node)) unwrap(byAnchor.get(node));
        else if (byWrapper.has(node)) unwrap(node, false);
        else if (node.nodeType === Node.ELEMENT_NODE) restore(node);
      }
      for (const node of record.addedNodes) {
        if (!byWrapper.has(node)) collect(node);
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

  return function stop() {
    running = false;
    clearTimeout(timer);
    observer.disconnect();
    waiting.clear();
    restore(document);
  };
};
