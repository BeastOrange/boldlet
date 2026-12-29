const $ = selector => document.querySelector(selector);
const params = new URLSearchParams(location.search);
let zh;
const labels = {
  prev: ["Previous passage","上一篇"], next: ["Next passage","下一篇"],
  panel: ["Reading settings","阅读设置"], close: ["Close","关闭"],
  whyBody: [
    "Phrases keeps related words together. Words emphasizes one word in each group. Word starts uses spelling patterns. Compare with plain text to find what feels comfortable. Research on reading speed is mixed.",
    "「词组」一起加粗相邻的搭配，「整词」只加粗其中的中心词，「词首」根据拼写选择加粗位置。可以随时关闭加粗，对照原文。研究尚未发现稳定的提速效果。"
  ],
};
const copy = key => labels[key][zh ? 1 : 0];
const page = $(".page");
const categories = { Fiction:"小说", Essay:"随笔", "Field notes":"观察笔记" };
const recall = BoldletRecall($(".prose"), () => zh);
const settings = { ...BoldletType.defaults, size: 23 };
if (params.get("speech") === "1") settings.linking = true;
const trialMode = params.get("style");
if (Boldlet.modes.includes(trialMode)) settings.mode = trialMode;
else if (trialMode === "plain") settings.emphasis = false;
let current = 0;
let panel;
function category() {
  const name = samples[current].category;
  $("#category").textContent = zh ? categories[name] || name : name;
}
function render(data, key) {
  const story = samples[current];
  const prose = $(".prose");
  const line = ({text, variants, links}) => Boldlet.fragment(text,
    data.emphasis ? variants[data.mode] : [], data.strength, data.linking ? links : [], zh, key === "linking");
  if (key === "linking") {
    story.paragraphs.forEach((paragraph,i) => {
      if (paragraph.links.length) prose.children[i].replaceChildren(line(paragraph));
    });
    return;
  }
  Boldlet.keepLines(prose);
  if (key === "mode") {
    const visible = Boldlet.inkView(prose.children);
    story.paragraphs.forEach((paragraph,i) => {
      const block = prose.children[i];
      Boldlet.replaceInk(block,line(paragraph),visible);
    });
    return;
  }
  BoldletType.apply(page, data);
  $("#story-title").textContent = story.title;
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
  $("#make-card").title = zh ? "制作卡片" : "Make card";
  for (const key of ["prev", "next", "close"]) $("#" + key).setAttribute("aria-label", copy(key));
  $("aside").setAttribute("aria-label", copy("panel"));
  panel = BoldletType.controls($(".controls"), {
    zh, initial: panel?.get() || settings, reset: settings,
    change(data, key) {
      if (key === "init" && panel) return;
      if (key === "strength") Boldlet.reweight(page, data.strength);
      else if (key === "linking") {
        const prose = $(".prose");
        if (!data.linking) Boldlet.hideLines(prose, () => render(panel.get(), key));
        else if (!Boldlet.keepLines(prose)) render(data, key);
      } else if (["init","emphasis","mode","reset"].includes(key)) render(data, key);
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
$("[data-modal=why]").onclick = event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  $("#dialog-title").textContent = event.currentTarget.textContent;
  $("dialog p").textContent = copy("whyBody");
  $("dialog").showModal();
};
$("#close").onclick = () => $("dialog").close();
BoldletUI.ready.then(() => {
  BoldletUI.mount(localize);
  const open = BoldletCards.bind($("#make-card"),$(".prose"),() => panel.get(),() => samples[current].title);
  if (location.hash === "#card") open();
});
