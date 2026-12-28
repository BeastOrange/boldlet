const $ = selector => document.querySelector(selector);
const params = new URLSearchParams(location.search);
let zh = params.get("lang") === "zh" || (!params.has("lang") && navigator.language.startsWith("zh"));
const labels = {
  intro: ["Adaptive word emphasis for English reading", "为英文阅读自适应加粗词首"],
  guide: ["Guide", "指南"], install: ["Install", "安装"], appearance: ["Appearance", "排版"],
  prev: ["Previous passage","上一篇"], next: ["Next passage","下一篇"],
  panel: ["Reading settings","阅读设置"], close: ["Close","关闭"],
  why: ["How emphasis works","加粗原理"], credits: ["Credits","开源许可"], privacy: ["Privacy","隐私"],
  whyBody: [
    "Boldlet looks for familiar spelling patterns and possible breaks within English words. It leaves most short words alone and spaces out the bold parts. Try switching emphasis off to compare. Studies have yet to show a consistent improvement in reading speed or comprehension.",
    "boldlet 根据英文拼写和断词规则选择加粗位置，避开大部分短词，减少相邻词连续加粗。关闭词首加粗可对比原文。现有研究尚未证实这种排版能稳定提高阅读速度或理解水平。"
  ],
  study: ["Read the study on second-language reading", "查看二语阅读研究"],
  privacyBody: [
    "This page runs on three built-in passages. It uses no analytics. The extension formats articles on your device and saves preferences and paused hostnames in Chrome. It sends no article text to a server.",
    "本页只使用三篇内置短文，没有访问统计。扩展在本机处理文章，只在 Chrome 中保存偏好和暂停的主机名，不上传文章内容。"
  ],
};
const copy = key => labels[key][zh ? 1 : 0];
const page = $(".page");
const settings = { ...BoldletType.defaults, size: 23 };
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
    const { weight, ranges } = variants[data.strength + data.shortWords];
    p.style.setProperty("--emphasis", weight);
    let cursor = 0;
    if (data.emphasis) {
      for (const [a,b] of ranges) {
        const prefix = document.createElement("b");
        prefix.textContent = text.slice(a,b);
        p.append(text.slice(cursor,a),prefix);
        cursor = b;
      }
    }
    p.append(text.slice(cursor));
    return p;
  }));
}

function localize() {
  const language = zh ? "zh" : "en";
  document.documentElement.lang = zh ? "zh-CN" : "en";
  document.title = "boldlet | " + copy("intro");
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
      if (["init","strength","emphasis","shortWords","reset"].includes(key)) render(data);
      else BoldletType.apply(page, data);
    },
  });
}

$("#lang").onclick = () => {
  zh = !zh;
  history.replaceState(null, "", "?lang=" + (zh ? "zh" : "en"));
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
