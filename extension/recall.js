// Optional recall exercise confined to the article. Native highlights keep
// selection, copy, spacing and the text itself intact, even across accent spans.
globalThis.BoldletRecall = (prose, chinese, beforeNode) => {
  if (!CSS.highlights || !globalThis.Highlight) return;
  const t = (en, zh) => chinese() ? zh : en;
  const bar = document.createElement("div");
  bar.className = "recall";
  bar.hidden = true;
  const action = document.createElement("button");
  const done = document.createElement("button");
  action.type = done.type = "button";
  action.className = "btn primary";
  bar.append(action, done);
  if (beforeNode) beforeNode.before(bar);
  else document.body.append(bar);
  const word = "[a-z]+(?:['’-][a-z]+)*";
  const pattern = new RegExp("^" + word + "(?:\\s+" + word + "){0,4}$", "i");
  const edge = /[\p{L}\p{M}\p{N}_'’-]/u;
  let selected, marks, masked;

  function reset() {
    CSS.highlights.delete("boldlet-hidden");
    CSS.highlights.delete("boldlet-shown");
    marks = selected = undefined;
    bar.hidden = true;
  }

  function matches(phrase) {
    // Only literal words, spaces, hyphens and apostrophes pass pattern.
    const re = new RegExp(phrase.replace(/[’']/g, "['’]").replace(/\s+/g, "\\s+"), "gi");
    const result = new Highlight();
    for (const block of prose.querySelectorAll("p, blockquote")) {
      if (block.dataset.language === "other") continue;
      const text = block.textContent;
      const walker = document.createTreeWalker(block,NodeFilter.SHOW_TEXT);
      let node = walker.nextNode(), base = 0;
      function at(index) {
        while (node && base + node.length < index) {
          base += node.length;
          node = walker.nextNode();
        }
        return [node, index - base];
      }
      for (const match of text.matchAll(re)) {
        const a = match.index, b = a + match[0].length;
        if (edge.test(text[a-1] || "") || edge.test(text[b] || "")) continue;
        const range = new Range();
        range.setStart(...at(a));
        range.setEnd(...at(b));
        result.add(range);
      }
    }
    return result;
  }

  function offer() {
    const selection = getSelection();
    if (selection.isCollapsed) {
      if (!marks && !bar.contains(document.activeElement)) reset();
      return;
    }
    if (!prose.contains(selection.anchorNode) || !prose.contains(selection.focusNode)) return;
    reset();
    const range = selection.getRangeAt(0);
    const block = range.startContainer.parentElement?.closest("p,blockquote");
    if (!block || !block.contains(range.endContainer) || block.dataset.language === "other") return;
    const raw = range.toString();
    const phrase = raw.trim();
    if (phrase.length > 64 || !pattern.test(phrase)) return;
    const before = range.cloneRange();
    before.selectNodeContents(block);
    before.setEnd(range.startContainer,range.startOffset);
    const start = before.toString().length + raw.indexOf(phrase);
    const text = block.textContent;
    if (edge.test(text[start-1] || "") || edge.test(text[start+phrase.length] || "")) return;
    selected = phrase;
    bar.classList.toggle("above",range.getBoundingClientRect().bottom > innerHeight - 90);
    bar.hidden = false;
    localize();
  }

  function localize() {
    if (bar.hidden) return;
    action.textContent = !marks ? t("Hide in article","在文中遮住") :
      masked ? t("Reveal","显示答案") : t("Hide again","再次遮住");
    done.textContent = marks ? t("Done","完成") : t("Cancel","取消");
  }

  action.onclick = () => {
    if (!marks) {
      marks = matches(selected);
      if (!marks.size) return reset();
      masked = false;
      getSelection().removeAllRanges();
    }
    masked = !masked;
    CSS.highlights.delete(masked ? "boldlet-shown" : "boldlet-hidden");
    CSS.highlights.set(masked ? "boldlet-hidden" : "boldlet-shown", marks);
    localize();
  };
  done.onclick = reset;
  bar.onmousedown = event => event.preventDefault();
  document.addEventListener("selectionchange", offer);
  document.addEventListener("keydown", event => {
    if (!bar.hidden && event.key === "Escape") {
      reset();
      event.stopPropagation();
    }
  }, true);
  new MutationObserver(records => {
    if (records.some(record => !Boldlet.inkCleanup(record))) reset();
  }).observe(prose, {childList:true, subtree:true});
  return { localize };
};
