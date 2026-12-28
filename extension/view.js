(async () => {
  const zh = chrome.i18n.getUILanguage().startsWith("zh");
  const t = (english, chinese) => zh ? chinese : english;
  const tab = Number(new URLSearchParams(location.search).get("tab"));
  const $ = selector => document.querySelector(selector);
  const controls = $("#controls");
  const adjust = $("#adjust");
  const progress = $("#status");
  const article = $("article");
  const prose = $(".prose");
  document.documentElement.lang = zh ? "zh-CN" : "en";
  progress.textContent = t("Opening article…", "正在打开文章…");
  $("#exit").textContent = t("Close reader","关闭阅读器");
  $("#exit").onclick = () => window.close();
  $("button span").textContent = t("Appearance", "排版");
  controls.setAttribute("aria-label", t("Appearance", "排版"));
  function panel(open) {
    controls.hidden = !open;
    adjust.setAttribute("aria-expanded", String(open));
    if (!open) adjust.focus();
  }
  adjust.onclick = () => panel(controls.hidden);
  document.onkeydown = event => { if (event.key === "Escape" && !controls.hidden) panel(false); };

  async function sample() {
    const [first] = await (await fetch(chrome.runtime.getURL("passages.json"))).json();
    return { title: first.title, host: t("Sample article", "示例文章"),
      blocks: first.paragraphs.map(text => ({ text, kind: "p", lang: "en" })) };
  }
  const source = new URLSearchParams(location.search).has("sample")
    ? await sample() : await chrome.tabs.sendMessage(tab, { type: "boldlet:extract" }).catch(() => null);
  if (!source?.blocks?.length) {
    progress.textContent = source?.error
      ? t("No English article found. Try a page with more text.", "未找到英文正文，请在文章页重试。")
      : t("Reopen the reader from the original page.", "请从原网页重新打开阅读器。");
    adjust.hidden = true;
    return;
  }
  const { readerPrefs, strength, mode, enabled, ...paused } =
    await chrome.storage.local.get(["readerPrefs","strength","mode","enabled","paused:" + source.host]);
  const initial = readerPrefs || {
    strength, mode, emphasis: enabled !== false && !paused["paused:" + source.host],
  };
  $("#source").textContent = source.host;
  $("h1").textContent = document.title = source.title;
  const entries = source.blocks.map(block => {
    const node = document.createElement(block.kind);
    node.textContent = block.text;
    node.dataset.language = block.lang;
    prose.append(node);
    return { node, ...block };
  });
  BoldletRecall(prose, () => zh);
  progress.hidden = true;
  article.hidden = false;

  let revision = 0;
  async function emphasize(data) {
    const current = ++revision;
    for (let i = 0; i < entries.length; i += 12) {
      await Promise.all(entries.slice(i, i + 12).map(async ({ node, kind, text, lang }) => {
        if (kind === "h2") return;
        const ranges = data.emphasis ? await BoldletLanguage.ranges(
          text, lang, data, line => chrome.i18n.detectLanguage(line)
        ) : [];
        if (revision === current) node.replaceChildren(Boldlet.fragment(text, ranges, data.strength));
      }));
      if (revision !== current) return;
      if (i + 12 < entries.length) await new Promise(resolve => setTimeout(resolve, 0));
    }
  }

  BoldletType.controls(controls, {
    zh, initial,
    change(data, key) {
      BoldletType.apply(document.body, data);
      if (["init", "reset", "strength", "emphasis", "mode"].includes(key)) emphasize(data);
      if (key !== "init") chrome.storage.local.set({ readerPrefs: data }).catch(() => {
        progress.hidden = false;
        progress.textContent = t("Could not save settings.", "设置未能保存。");
      });
    },
  });
})().catch(() => {
  document.querySelector("#status").textContent = chrome.i18n.getMessage("loadError");
});
