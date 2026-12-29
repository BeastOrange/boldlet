(async () => {
  await BoldletUI.ready;
  let zh = BoldletUI.zh;
  const t = (english, chinese) => zh ? chinese : english;
  const tab = Number(new URLSearchParams(location.search).get("tab"));
  const $ = selector => document.querySelector(selector);
  const controls = $("#controls");
  const adjust = $("#adjust");
  const progress = $("#status");
  const article = $("article");
  const prose = $(".prose");
  const isSample = new URLSearchParams(location.search).has("sample");
  let status = ["Opening article…", "正在打开文章…"];
  let options, recall;
  function showStatus(en, cn) {
    status = [en, cn];
    progress.hidden = false;
    progress.textContent = t(en, cn);
  }
  function saveError() { showStatus("Could not save settings.", "设置未能保存。"); }
  document.addEventListener("boldlet:save-error", saveError);
  BoldletUI.mount(chinese => {
    zh = chinese;
    if (!progress.hidden) progress.textContent = t(...status);
    $("#make-card").title = $("#make-card span").textContent = t("Make card","制作卡片");
    $("#exit").textContent = t("Close reader","关闭阅读器");
    $("#adjust span").textContent = t("Appearance", "排版");
    controls.setAttribute("aria-label", t("Appearance", "排版"));
    if (isSample) {
      $("#source").lang = document.documentElement.lang;
      $("#source").textContent = t("Sample article", "示例文章");
    }
    if (options) showControls(options.get());
    recall?.localize();
    Boldlet.relabel(prose, zh);
  });
  $("#exit").onclick = () => window.close();
  function panel(open) {
    controls.hidden = !open;
    adjust.setAttribute("aria-expanded", String(open));
    if (!open) adjust.focus();
  }
  adjust.onclick = () => panel(controls.hidden);
  document.onkeydown = event => {
    if ($(".card-editor")) return;
    if (event.key === "Escape" && !event.defaultPrevented && !controls.hidden &&
        !$(".font-menu[data-open]") && !$(".font-trigger[aria-expanded=true]")) panel(false);
  };

  async function sample() {
    const [first] = await (await fetch(chrome.runtime.getURL("passages.json"))).json();
    return { title: first.title, host: t("Sample article", "示例文章"),
      blocks: first.paragraphs.map(text => ({ text, kind: "p", lang: "en" })) };
  }
  const source = isSample
    ? await sample() : await chrome.tabs.sendMessage(tab, { type: "boldlet:extract" }).catch(() => null);
  if (!source?.blocks?.length) {
    if (source?.error) showStatus("No English article found. Try a page with more text.", "未找到英文正文，请在文章页重试。");
    else showStatus("Reopen the reader from the original page.", "请从原网页重新打开阅读器。");
    adjust.hidden = true;
    return;
  }
  const { readerPrefs, strength, mode, enabled, linking, ...paused } =
    await chrome.storage.local.get(["readerPrefs","strength","mode","enabled","linking","paused:" + source.host]);
  const initial = readerPrefs || {
    strength, mode, emphasis: isSample || (enabled !== false && !paused["paused:" + source.host]),
  };
  if (!isSample) $("#source").textContent = source.host;
  $("h1").textContent = document.title = source.title;
  const entries = source.blocks.map(block => {
    const node = document.createElement(block.kind);
    node.textContent = block.text;
    node.dataset.language = block.lang;
    prose.append(node);
    return { node, ...block };
  });
  recall = BoldletRecall(prose, () => zh, $("header .row"));
  progress.hidden = true;
  article.hidden = false;

  const cache = new Map();
  let revision = 0, activeStrength;
  async function emphasize(data, speechOnly, changeMode = false) {
    const current = ++revision;
    if (!data.linking) BoldletSpeech.release();
    const isCurrent = () => current === revision;
    const reveal = speechOnly && data.linking ? Boldlet.inView(prose.children) : undefined;
    const visible = changeMode ? Boldlet.inkView(prose.children) : undefined;
    let i = 0;
    while (i < entries.length) {
      const start = i;
      let chars = 0;
      while (i < entries.length && !BoldletLanguage.batchFull(i - start, chars)) chars += entries[i++].text.length;
      await Promise.all(entries.slice(start, i).map(async entry => {
        const {node, kind, text, lang} = entry;
        if (kind === "h2") return;
        const mode = data.emphasis ? data.mode : "plain";
        const same = speechOnly && entry.mode === mode;
        if (same && !entry.speech && !data.linking) return;
        const {ranges, links} = data.emphasis || data.linking ? await BoldletLanguage.analyze(
          text, lang, data, line => chrome.i18n.detectLanguage(line), cache, isCurrent
        ) : {ranges:[], links:[]};
        if (!isCurrent() || (same && !entry.speech && !links.length)) return;
        Boldlet.replaceInk(node, Boldlet.fragment(text, ranges, activeStrength, links, zh, reveal?.(node)), visible);
        entry.mode = mode;
        entry.speech = links.length > 0;
      }));
      if (revision !== current) return;
      if (i < entries.length) await BoldletLanguage.yieldTask();
    }
  }

  function showControls(initial) {
    options = BoldletType.controls(controls, {
      zh, initial,
      change(data, key) {
        if (key === "init" && options) return;
        activeStrength = data.strength;
        if (key === "strength") Boldlet.reweight(prose, activeStrength);
        else if (!["linking", "external"].includes(key)) BoldletType.apply(document.body, data);
        if (key === "linking" || key === "external") {
          if (!data.linking) Boldlet.hideLines(prose, () => emphasize(options.get(), true));
          else if (!Boldlet.keepLines(prose)) emphasize(data, true);
        } else if (["init", "reset", "emphasis", "mode"].includes(key)) {
          Boldlet.keepLines(prose);
          emphasize(data, false, key === "mode");
        }
        if (key !== "init" && key !== "external") {
          const {linking, ...readerPrefs} = data;
          const changes = key === "linking" ? {} : {readerPrefs};
          if (key === "linking" || key === "reset") changes.linking = linking;
          chrome.storage.local.set(changes).catch(saveError);
        }
      },
    });
  }
  showControls({...initial, linking});
  $("#make-card").hidden = false;
  BoldletCards.bind($("#make-card"), prose, () => options.get(), () => isSample ? source.title : "");
  if (isSample) panel(true);
  chrome.storage.local.onChanged.addListener(changes => {
    if (changes.linking && options.get().linking !== Boolean(changes.linking.newValue)) {
      options.set({linking:changes.linking.newValue === true}, "external");
    }
  });
})().catch(() => {
  document.querySelector("#status").textContent = chrome.i18n.getMessage("loadError");
});
