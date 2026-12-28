// Reader pages receive only plain text and a small set of block types.
// Never transfer a site's HTML, styles, frames, images or scripts.
globalThis.extractBoldletArticle = async () => {
  const copy = document.cloneNode(true);
  const skip = "script,style,template,noscript,form,button,input,textarea,nav,menu,aside,footer,dialog,iframe,canvas,svg,code,pre,[hidden],[aria-hidden=true],[contenteditable],[role=textbox],[role=navigation]";
  copy.querySelectorAll(skip).forEach(node => node.remove());
  for (const wrapper of copy.querySelectorAll("span[data-boldlet]")) {
    wrapper.replaceWith(copy.createTextNode(wrapper.textContent));
  }
  const clean = text => text?.replace(/\s+/gu, " ").trim() || "";
  const fallback = copy.querySelector("article,main,[role=main]") || copy.body;
  const title = clean(fallback.querySelector("h1")?.textContent) || clean(copy.title);
  let parsed;
  try {
    parsed = new Readability(copy.cloneNode(true), {
      serializer: node => node,
      charThreshold: 120,
      maxElemsToParse: 60000,
    }).parse();
  } catch { /* Use the semantic container on pages Readability cannot parse. */ }

  const selector = "h2,h3,h4,p,blockquote,li,figcaption";
  function blocksFrom(root) {
    const blocks = [];
    const base = BoldletLanguage.languageOf(fallback);
    for (const node of root.querySelectorAll(selector)) {
      if (node.querySelector(selector)) continue;
      const text = clean(node.textContent);
      if (!text || text === title) continue;
      const lang = node.closest("[lang]") ? BoldletLanguage.languageOf(node) : base;
      const kind = node.tagName.startsWith("H") ? "h2" : node.closest("blockquote") ? "blockquote" : "p";
      blocks.push({ kind, text, lang });
    }
    return blocks;
  }
  let blocks = parsed?.content ? blocksFrom(parsed.content) : [];
  if (!blocks.length || !blocks.some(block => block.kind === "p" && block.text.length >= 45)) {
    const semantic = blocksFrom(fallback);
    if (semantic.length) blocks = semantic;
  }
  const sample = blocks.filter(block => block.kind !== "h2" && block.lang !== "other")
    .map(block => block.text).join(" ").slice(0, 2400);
  if (!sample || !await BoldletLanguage.isEnglish(sample, "unknown", text => chrome.i18n.detectLanguage(text))) {
    return { error: "empty" };
  }
  return {
    title: title || clean(parsed?.title) || location.hostname,
    host: location.hostname,
    blocks,
  };
};
