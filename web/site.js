const $ = selector => document.querySelector(selector);
const params = new URLSearchParams(location.search);
let zh = params.get("lang") === "zh" || (!params.has("lang") && navigator.language.startsWith("zh"));
const labels = {
  intro: ["English reading for Chrome", "Chrome 英文阅读扩展"],
  compare: ["Compare styles","试读对比"], guide: ["Guide", "指南"], install: ["Install", "安装"], appearance: ["Appearance", "排版"],
  prev: ["Previous passage","上一篇"], next: ["Next passage","下一篇"],
  panel: ["Reading settings","阅读设置"], close: ["Close","关闭"],
  why: ["How emphasis works","加粗原理"], license: ["License","许可"], credits: ["Credits","致谢"], privacy: ["Privacy","隐私"],
  whyBody: [
    "Phrases keeps related words together. Words emphasizes one word in each group. Word starts uses spelling patterns. Compare with plain text to find what feels comfortable. Research on reading speed is mixed.",
    "「词组」一起加粗相邻的搭配，「整词」只加粗其中的中心词，「词首」根据拼写选择加粗位置。可以随时关闭加粗，对照原文。研究尚未发现稳定的提速效果。"
  ],
  study: ["Read the study on second-language reading", "查看二语阅读研究"],
  privacyBody: [
    "This page runs on three built-in passages. It uses no analytics. The extension formats articles on your device and saves preferences and paused hostnames in Chrome. It sends no article text to a server.",
    "本页只使用三篇内置短文，没有访问统计。扩展在本机处理文章，只在 Chrome 中保存偏好和暂停的主机名，不上传文章内容。"
  ],
};
const copy = key => labels[key][zh ? 1 : 0];
const page = $(".page");
BoldletRecall($(".prose"), () => zh);
const settings = { ...BoldletType.defaults, size: 23 };
const trialMode = params.get("style");
if (Boldlet.modes.includes(trialMode)) settings.mode = trialMode;
else if (trialMode === "plain") settings.emphasis = false;
let current = 0;
let panel;
function render(data) {
  BoldletType.apply(page, data);
  const story = samples[current];
  $("h1").textContent = story.title;
  $("#number").textContent = "0" + (current + 1) + " / 0" + samples.length;
  $("#category").textContent = story.category;
  $(".prose").replaceChildren(...story.paragraphs.map(({text,variants}) => {
    const p = document.createElement("p");
    p.append(Boldlet.fragment(text, data.emphasis ? variants[data.mode] : [], data.strength));
    return p;
  }));
}

function localize() {
  const language = zh ? "zh" : "en";
  document.documentElement.lang = zh ? "zh-CN" : "en";
  document.title = "boldlet | " + copy("intro");
  $(".brand").href = "./index.html?lang=" + language;
  $("#compare-styles").href = "compare.html?lang=" + language;
  $("#guide").href = "guide.html?lang=" + language + "#action";
  $("#get").href = "guide.html?lang=" + language;
  $("#platform").textContent = zh ? "到 Chrome" : " in Chrome";
  $("#lang").textContent = zh ? "English" : "简体中文";
  for (const node of document.querySelectorAll("[data-text]")) node.textContent = copy(node.dataset.text);
  for (const key of ["prev", "next", "close"]) $("#" + key).setAttribute("aria-label", copy(key));
  $("aside").setAttribute("aria-label", copy("panel"));
  const next = $(".controls").cloneNode(false);
  $(".controls").replaceWith(next);
  panel = BoldletType.controls(next, {
    zh, initial: panel?.get() || settings, reset: settings,
    change(data, key) {
      if (["init","strength","emphasis","mode","reset"].includes(key)) render(data);
      else BoldletType.apply(page, data);
    },
  });
}

$("#lang").onclick = () => {
  zh = !zh;
  if (location.protocol !== "file:") history.replaceState(null, "", "?lang=" + (zh ? "zh" : "en"));
  localize();
};
$("#customize").onclick = event => {
  const el = event.currentTarget;
  el.setAttribute("aria-expanded", String(el.getAttribute("aria-expanded") !== "true"));
};
function turn(step) {
  current = (current + step + samples.length) % samples.length;
  render(panel.get());
}
$("#next").onclick = () => turn(1);
$("#prev").onclick = () => turn(-1);
for (const button of document.querySelectorAll("[data-modal]")) {
  button.onclick = () => {
    const key = button.dataset.modal;
    $("#dialog-title").textContent = copy(key);
    $("dialog p").textContent = copy(key + "Body");
    $("#study").hidden = key !== "why";
    $("dialog").showModal();
  };
}
$("#close").onclick = () => $("dialog").close();
localize();
