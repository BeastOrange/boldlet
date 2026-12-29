// Website only. Stable language URLs win over previously stored preferences.
// A file:// URL may not change paths with replaceState. Keep its language in
// the query on that document, but link to the actual localized files.
globalThis.BoldletSite = (() => {
  let locale = document.documentElement.lang === "zh-CN" ? "zh" : "en";
  const language = locale;
  const disk = location.protocol === "file:";

  function link(url, state, contrast) {
    const zh = state.language === "zh";
    const here = url.href === location.href;
    if (!(disk && here)) {
      const name = url.pathname.split("/").pop().replace(/(-zh)?\.html$/, "");
      const home = !name || ["index","zh"].includes(name);
      const file = home ? (zh ? "zh.html" : disk ? "index.html" : "") : name+(zh ? "-zh" : "")+".html";
      url.pathname = url.pathname.slice(0, url.pathname.lastIndexOf("/")+1) + file;
    }
    const params = url.searchParams;
    if (disk) params.set("lang",state.language);
    else params.delete("lang");
    // Nondefault choices still travel between pages when storage is blocked.
    for (const [key,value,initial] of [
      ["theme",state.theme,"system"],["light",state.light,"white"],["contrast",contrast,BoldletContrast.initial],
    ]) {
      if (disk || value !== initial || params.has(key)) params.set(key,value);
    }
    return url.href;
  }

  function translate(zh) {
    const next = zh ? "zh" : "en";
    if (locale === next) return;
    for (const node of document.querySelectorAll("[data-other]")) {
      const attr = node.tagName === "META" ? "content" : node.tagName === "LINK" ? "href" : "textContent";
      const old = node[attr];
      node[attr] = node.dataset.other;
      node.dataset.other = old;
    }
    locale = next;
  }

  // A direct link shows the same sentence immediately. Keep the styles out of
  // the way of readers who prefer to rate the four passages without labels.
  document.addEventListener("DOMContentLoaded", () => {
    const styles = document.getElementById("styles");
    if (!styles) return;
    const openExamples = () => {
      styles.open = location.hash === "#styles";
      if (styles.open) styles.scrollIntoView();
    };
    openExamples();
    addEventListener("hashchange",openExamples);
  });

  return {language, link, translate};
})();
