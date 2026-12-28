const $ = selector => document.querySelector(selector);
const params = new URLSearchParams(location.search);
let zh;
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
    "The demo remembers your language, theme and contrast on this device. Reading impressions stay in this tab. The extension saves settings and paused sites in Chrome. Article text stays on your device.",
    "演示页在本机记住语言、主题和对比度，试读感受仅保留在当前标签页。扩展在 Chrome 中保存偏好和暂停的网站，文章只在本机处理。"
  ],
};
const copy = key => labels[key][zh ? 1 : 0];
const page = $(".page");
const categories = { Fiction:"小说", Essay:"随笔", "Field notes":"观察笔记" };
const recall = BoldletRecall($(".prose"), () => zh);
const settings = { ...BoldletType.defaults, size: 23 };
const trialMode = params.get("style");
if (Boldlet.modes.includes(trialMode)) settings.mode = trialMode;
else if (trialMode === "plain") settings.emphasis = false;
let current = 0;
let panel;
function category() {
  const name = samples[current].category;
  $("#category").textContent = zh ? categories[name] || name : name;
}
function render(data, speechOnly = false) {
  const story = samples[current];
  const prose = $(".prose");
  const line = ({text, variants, links}) => Boldlet.fragment(text,
    data.emphasis ? variants[data.mode] : [], data.strength, data.linking ? links : [], zh, speechOnly);
  if (speechOnly) {
    story.paragraphs.forEach((paragraph,i) => {
      if (paragraph.links.length) prose.children[i].replaceChildren(line(paragraph));
    });
    return;
  }
  Boldlet.keepLines(prose);
  BoldletType.apply(page, data);
  $("h1").textContent = story.title;
  $("#number").textContent = "0" + (current + 1) + " / 0" + samples.length;
  category();
  prose.replaceChildren(...story.paragraphs.map(paragraph => {
    const p = document.createElement("p");
    p.append(line(paragraph));
    return p;
  }));
}

function localize(chinese) {
  zh = chinese;
  recall?.localize();
  Boldlet.relabel($(".prose"), zh);
  category();
  document.title = "boldlet | " + copy("intro");
  $("#platform").textContent = zh ? "到 Chrome" : " in Chrome";
  for (const node of document.querySelectorAll("[data-text]")) node.textContent = copy(node.dataset.text);
  for (const key of ["prev", "next", "close"]) $("#" + key).setAttribute("aria-label", copy(key));
  $("aside").setAttribute("aria-label", copy("panel"));
  panel = BoldletType.controls($(".controls"), {
    zh, initial: panel?.get() || settings, reset: settings,
    change(data, key) {
      if (key === "init" && panel) return;
      if (key === "strength") Boldlet.reweight(page, data.strength);
      else if (key === "linking") {
        const prose = $(".prose");
        if (!data.linking) Boldlet.hideLines(prose, () => render(panel.get(), true));
        else if (!Boldlet.keepLines(prose)) render(data, true);
      } else if (["init","emphasis","mode","reset"].includes(key)) render(data);
      else BoldletType.apply(page, data);
    },
  });
}

if (location.hash === "#appearance") $("#customize").setAttribute("aria-expanded","true");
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
BoldletUI.ready.then(() => BoldletUI.mount(localize));
