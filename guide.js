const installed = location.protocol === "chrome-extension:";
const $ = name => document.querySelector(name);
const steps = [
  { id:"install", label:["Install","安装"], title:["Add boldlet to Chrome","添加到 Chrome"],
    body:[
      ["Download and unzip boldlet. Open chrome://extensions and turn on Developer mode.",
        "下载并解压 boldlet。打开 chrome://extensions，开启「开发者模式」。"],
      ["Click Load unpacked and choose the folder containing manifest.json.",
        "点击「加载未打包的扩展程序」，选择包含 manifest.json 的文件夹。"],
    ],
    alt:["Chrome’s Extensions page with Developer mode on and Load unpacked available", "Chrome 已开启开发者模式，左上方可加载未打包的扩展程序"] },
  { id:"action", label:["Emphasis","加粗"], title:["Choose what to bold","选择加粗方式"],
    body:[
      ["Open boldlet from the toolbar. Choose phrases, words or word starts, then adjust the contrast.",
        "在工具栏打开 boldlet。可按词组、整词或词首加粗，用「对比度」调节深浅。"],
      ["For pronunciation tips, turn on Connected speech and hover over a blue line.",
        "开启「连读与省音」，将鼠标移到蓝线上查看发音提示。"],
    ],
    alt:["The toolbar set to Phrases and 80% contrast, with a blue line joining the t sounds in support to", "工具栏已选词组，对比度为 80%，蓝线连接 support to 中的两个 t"] },
  { id:"launcher", label:["Shortcuts","快捷操作"], title:["Apply your settings","在网页上应用设置"],
    body:[
      ["Press Option+R on Mac or Alt+R on Windows to apply your saved settings to this page.",
        "Mac 按 Option+R，Windows 按 Alt+R，即可在当前网页应用已保存的设置。"],
      ["Hover over the b at the edge of the page. Click to open settings, drag to move it or select × to hide it.",
        "悬停在页边的 b 上可展开悬浮球。点击打开设置，拖动可换边，点 × 选择隐藏范围。"],
    ],
    alt:["The floating b expanded beside an article, with the hide button above it", "英文正文右侧展开的悬浮球和隐藏按钮"] },
  { id:"reader", label:["Reader","阅读器"], title:["Set the type and spacing","调整阅读版式"],
    body:[
      ["Click Open reader, then Appearance to change the typeface, text size, spacing and background.",
        "点击「打开阅读器」，在「排版」里调整字体、字号、间距和背景。"],
      ["The sample opens with the panel in view.",
        "试读文章默认展开排版栏。"],
    ],
    alt:["The last ferry in the reader with the Appearance panel open", "试读文章 The last ferry 和展开的排版栏"] },
].slice(installed ? 1 : 0);
const frame = $(".window");
const viewer = $("dialog");
let zh, current;
const local = pair => pair[zh ? 1 : 0];

function showScreenshot() {
  const paper = BoldletUI.paper;
  // Chrome's installation screen has only light and dark variants.
  const variant = paper === "white" || (current === "install" && paper === "cream") ? "" : "-" + paper;
  const image = $(".capture");
  const locale = current === "launcher" ? "" : zh ? "-zh-CN" : "-en-US";
  const suffix = variant + locale + ".png";
  const small = $("picture source");
  if (current === "launcher" || current === "install") small.srcset = "guide/" + current + "-small" + suffix;
  else small.removeAttribute("srcset");
  image.src = "guide/" + current + suffix;
  const excerpt = $(".excerpt");
  excerpt.hidden = current !== "action";
  const images = [image];
  if (!excerpt.hidden) {
    excerpt.src = "guide/excerpt" + variant + ".png";
    images.push(excerpt);
  }
  if (viewer.open) {
    for (const original of images.slice()) {
      const enlarged = viewer.querySelector("." + original.className);
      enlarged.src = original.src;
      images.push(enlarged);
    }
  }
  return Promise.allSettled(images.map(img => img.decode()));
}

function paragraph(pair) {
  const p = document.createElement("p");
  const parts = local(pair).split(/(Option\+R|Alt\+R|chrome:\/\/extensions|「[^」]+」|整词|词组|词首|鼠标|悬浮球)/);
  for (const [index, part] of parts.entries()) {
    if (!(index % 2)) { p.append(part); continue; }
    const term = document.createElement(part.endsWith("+R") ? "kbd" : part.startsWith("chrome:") ? "code" : "span");
    term.textContent = part;
    p.append(term);
  }
  return p;
}

function render() {
  if (viewer.open) viewer.close();
  if (installed) document.title = local(["Getting started", "使用指南"]) + " | boldlet";
  const home = installed ? "reader.html?sample" : BoldletUI.localLink("./index.html#appearance");
  $(".brand").href = home;
  const index = Math.max(0,steps.findIndex(s => "#" + s.id === location.hash));
  const step = steps[index];
  current = step.id;
  $("nav").setAttribute("aria-label",local(["Steps","步骤"]));
  $("nav").replaceChildren(...steps.map((item,i) => {
    const a = document.createElement("a");
    a.href = "#" + item.id;
    const number = document.createElement("span");
    number.textContent = "0" + (i + 1);
    number.setAttribute("aria-hidden","true");
    a.append(number,local(item.label));
    if (i === index) a.setAttribute("aria-current","step");
    return a;
  }));
  $("h1").textContent = local(step.title);
  $("#instructions").replaceChildren(...step.body.map(paragraph));

  const next = steps[index + 1];
  const sample = local(["Try a sample","试读文章"]);
  const direct = installed && !!next;
  $("#download").hidden = current !== "install";
  $("#download span").textContent = local(["Get the ZIP","下载安装包"]);
  $("#sample").hidden = !direct;
  $("#sample").textContent = sample;
  $("#sample").href = home;
  $("#next").className = current === "install" || direct ? "forward" : "btn primary";
  $("#next span").textContent = next ? local(["Next","下一步"]) : sample;
  $("#next").toggleAttribute("data-local",!next);
  $("#next").href = next ? "#" + next.id : home;
  $("#compare-styles").textContent = local(["Compare styles","试读对比"]);
  $("#compare-styles").hidden = current === "install" || direct;

  frame.dataset.step = current;
  $(".caption").textContent = current === "install" ? "chrome://extensions" :
    current === "reader" ? local(step.label) : "";
  $(".capture").alt = local(step.alt);
  frame.title = local(["Enlarge screenshot","放大截图"]);
  frame.setAttribute("aria-label",frame.title);
  frame.setAttribute("aria-description",local(step.alt));
  viewer.setAttribute("aria-label",local(step.title));
  $(".close").setAttribute("aria-label",local(["Close","关闭"]));
  showScreenshot();
}

frame.onclick = () => {
  const screen = $(".screen").cloneNode(true);
  screen.querySelector("source").remove();
  $(".zoom").replaceChildren(screen);
  viewer.dataset.step = current;
  viewer.showModal();
  // Keep the controls in view on narrow screens.
  $(".zoom").scrollLeft = current === "install" ? 0 : $(".zoom").scrollWidth;
};
viewer.onclick = event => {
  if (event.target === viewer || event.target.closest(".close")) viewer.close();
};
viewer.onclose = () => { if (!viewer.open) $(".zoom").replaceChildren(); };
BoldletUI.ready.then(() => BoldletUI.mount(chinese => { zh = chinese; render(); }, showScreenshot));
window.onhashchange = () => { render(); $("h1").focus({preventScroll:true}); window.scrollTo(0,0); };
