const installed = location.protocol === "chrome-extension:";
const $ = name => document.querySelector(name);
const steps = [
  { id: "install", label: ["Install","安装"],
    title: ["Add boldlet to Chrome","添加到 Chrome"],
    body: ["Unzip the release file. Open chrome://extensions, turn on Developer mode, then select Load unpacked. Choose the folder containing manifest.json.",
      "解压安装包，打开 chrome://extensions，开启「开发者模式」。点击「加载未打包的扩展程序」，选择包含 manifest.json 的文件夹。"],
    alt: ["Chrome extension settings with Developer mode and Load unpacked", "Chrome 中的开发者模式与加载按钮"] },
  { id: "action", label: ["Toolbar","工具栏"],
    title: ["Start with an article","打开一篇英文文章"],
    body: ["Refresh the page and open boldlet from the toolbar. Choose a style and drag Contrast to adjust how much the bold words stand out. For pronunciation tips, turn on Connected speech and hover over a blue line.",
      "刷新文章页，从工具栏打开 boldlet。选择加粗方式，拖动「对比度」调整重点词和正文的明暗差。开启「连读与省音」后，悬停在蓝线上可查看发音提示。"],
    alt: ["The toolbar with Connected speech on and a blue line joining the two t sounds in support to", "开启连读与省音后的工具栏，蓝线连接 support to 中的两个 t"] },
  { id: "launcher", label: ["Shortcuts","快捷操作"],
    title: ["Apply your settings","在当前页应用偏好"],
    body: ["Press Option+R on Mac or Alt+R on Windows to apply your settings. Hover over the b at the edge of the page. Click it for settings or choose × to hide it on this page, for this session or on all pages.",
      "Mac 按 Option+R，Windows 按 Alt+R，直接应用偏好。鼠标移到页面边缘的悬浮球上，点击可打开设置。点 × 可选择在当前页、本次浏览或所有页面关闭悬浮球。"],
    alt: ["A floating b beside an English article with the hide button visible", "英文正文右侧的悬浮球和隐藏按钮"] },
  { id: "reader", label: ["Reader","阅读器"],
    title: ["Set the page to your liking","调整阅读版式"],
    body: ["Choose Open reader, then Appearance to adjust the type, spacing and background. The sun and moon switch between light and dark. The monitor follows your system.",
      "点击「打开阅读器」，在「排版」中调整字体、字号、间距和背景。点太阳或月亮切换明暗，点显示器图标跟随系统。"],
    alt: ["The article beside type, spacing and background controls", "独立阅读器的正文与排版面板"] },
].slice(installed ? 1 : 0);
let zh, current;
function showScreenshot() {
  const paper = BoldletUI.paper;
  // Chrome's own installation toolbar has only light and dark variants.
  const variant = paper === "white" || (current === "install" && paper === "cream") ? "" : "-" + paper;
  const image = $("img");
  const locale = current === "launcher" ? "" : zh ? "-zh-CN" : "-en-US";
  image.src = "guide/" + current + variant + locale + ".png";
  // Include the decoded snapshot in the page reveal, even on a cold first visit.
  return image.decode().catch(() => {});
}
const local = pair => pair[zh ? 1 : 0];
function render() {
  document.title = local(["Getting started", "使用指南"]) + " | boldlet";
  const home = installed ? "reader.html?sample" : BoldletUI.localLink("./index.html");
  $(".brand").href = home;
  const index = Math.max(0, steps.findIndex(s => "#" + s.id === location.hash));
  const step = steps[index];
  $("#compare-styles").textContent = local(["Compare styles", "试读对比"]);
  $("#compare-styles").hidden = step.id === "install";
  $("nav").setAttribute("aria-label", local(["Steps", "步骤"]));
  $("nav").replaceChildren(...steps.map((item, i) => {
    const a = document.createElement("a");
    a.href = "#" + item.id;
    const number = document.createElement("span");
    number.textContent = "0" + (i + 1);
    a.append(number, local(item.label));
    if (i === index) a.setAttribute("aria-current", "step");
    return a;
  }));
  $("h1").textContent = local(step.title);
  $(".copy p").textContent = local(step.body);
  $("#download").hidden = step.id !== "install";
  $("#download").textContent = local(["Release files (repository access required)", "安装包（需要仓库访问权限）"]);
  current = step.id;
  showScreenshot();
  $("img").alt = local(step.alt);
  const next = steps[index + 1];
  $("#next").textContent = next ? local(["Next", "下一步"]) : local(["Try a sample","试读示例文章"]);
  $("#next").toggleAttribute("data-local", !next);
  $("#next").href = next ? "#" + next.id : home;
}
BoldletUI.ready.then(() => BoldletUI.mount(chinese => { zh = chinese; render(); }, showScreenshot));
window.onhashchange = () => { render(); $("h1").focus({preventScroll:true}); window.scrollTo(0, 0); };
