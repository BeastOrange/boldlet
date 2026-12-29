// Generate ordinary files that work under a GitHub Pages project path and
// when opened directly from a downloaded folder.
import { readFileSync, writeFileSync } from "node:fs";
import octicons from "@primer/octicons";

// Pin the published extension asset, independently of the development version.
const download = "https://github.com/BeastOrange/boldlet/releases/download/v0.9.0/boldlet-0.9.0.zip";
const edgeStore = "https://microsoftedge.microsoft.com/addons/detail/hkekhkdclfbgbngdoicajlmpdkjhdhhn";

// Store links stay external. Only the local Chrome guide inherits display preferences.
const edgeLink = (button = false) => `<a id="edge-store"${button ? ' class="btn primary"' : ""} href="${edgeStore}" target="_blank" rel="noopener noreferrer">
    <span><span class="install-verb" data-zh="安装到 ">Get for </span>Edge</span>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14"/></svg>
  </a>`;
const installLinks = `<div class="install-links">
  <a data-local class="btn" id="get" href="guide.html"><span><span class="install-verb" data-zh="安装到 ">Install in </span>Chrome</span></a>
  ${edgeLink(true)}
</div>`;

const pages = {
  index: {
    title: ["boldlet — English reading practice for Edge and Chrome", "boldlet 英文阅读插件 | 在 Edge 和 Chrome 中练习阅读速度"],
    description: [
      "Learn English phrases and practice reading faster in Edge or Chrome. Read with and without bold text, try connected speech cues and explore the research behind the exercise.",
      "在 Edge 或 Chrome 中用英文原文学词组，练习阅读速度。先借助加粗提示，再读原文。试用 boldlet 的词组、整词、词首加粗与连读提示，了解五篇阅读研究的发现和局限。"
    ],
  },
  guide: {
    title: ["Install boldlet in Microsoft Edge or Chrome", "在 Microsoft Edge 或 Chrome 中安装 boldlet 英文阅读插件"],
    description: [
      "Install boldlet from Microsoft Edge Add-ons or load the unpacked extension in Chrome. Try phrase emphasis, shortcuts and reader settings.",
      "从 Microsoft Edge 加载项商店安装 boldlet，或跟随截图在 Chrome 中加载解压后的扩展。了解词组加粗、快捷键和阅读器排版。"
    ],
  },
  compare: {
    title: ["Compare English reading styles and word emphasis | boldlet", "英文加粗试读对比 | 原文、词组、整词与词首 | boldlet"],
    description: [
      "Read four short English passages and rate each layout for comfort. Compare the original with bold phrases, whole words and word starts. No timer or quiz.",
      "试读四篇英文短文，只选阅读感受，不计时也不出题。把原文、词组、整词和词首加粗放在一起比较，找出舒服的英文阅读方式。"
    ],
  },
  "connected-speech": {
    title: ["English connected speech checker and examples | boldlet", "英语连读与省音标注工具 | 英文例句练习 | boldlet"],
    description: [
      "Enter an English sentence to mark shared consonants and possible dropped sounds. Practice support to and last night with local US English pronunciation cues.",
      "输入一句英文，在浏览器中标出相邻辅音和可能的省音。用 support to、last night 等例句练习英语连读，了解为什么看见两个 t 也不一定连读。"
    ],
  },
  privacy: {
    title: ["Privacy in the boldlet extension and web demo", "boldlet 扩展与在线试读的隐私说明"],
    description: [
      "See how boldlet processes English text on your device, why it needs access to web pages, what settings it stores and how to clear them.",
      "了解 boldlet 如何在设备上处理英文正文和练习句子，为什么扩展需要网页访问权限，以及哪些阅读偏好会保留、如何清除。"
    ],
  },
};

const escape = value => value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const read = file => readFileSync(file,"utf8");
const file = (page,zh) => (zh ? page === "index" ? "zh" : page+"-zh" : page)+".html";
const canonical = (base,page,zh) => new URL(page === "index" && !zh ? "./" : file(page,zh),base).href;

export function siteBase(value = "https://beastorange.github.io/boldlet/") {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || /[?#]/.test(url.href)) {
    throw new Error("BOLDLET_SITE_URL must be an HTTPS directory without credentials, query or hash.");
  }
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url;
}

const previews = {
  index: {
    prefix: "",
    alt: ["An English passage with last ferry and slipped away emphasized and a blue pronunciation cue.", "英文短文中加粗了 last ferry 和 slipped away，蓝线标出发音提示。"],
  },
  compare: {
    prefix: "compare-",
    alt: ["The last ferry slipped away. Compare plain text, bold phrases, whole words and word starts.", "The last ferry slipped away. 同一句话的原文、词组、整词与词首加粗对照。"],
  },
  "connected-speech": {
    prefix: "speech-",
    alt: ["Blue lines mark the two t sounds in support to and the optional t in last night.", "蓝线标出 support to 的两个 t 和 last night 中可能省略的 t。"],
  },
};

// A single pair of translations drives both static HTML and in-place switches.
function head(base,page,zh) {
  const info = pages[page];
  const urls = [canonical(base,page,false),canonical(base,page,true)];
  const {prefix,alt} = previews[page] ?? previews.index;
  const image = ["en","zh"].map(lang => new URL(`share-${prefix}${lang}.png`,base).href);
  const attr = (key,pair) => `${key}="${escape(pair[+zh])}" data-other="${escape(pair[+!zh])}"`;
  return `<title data-other="${escape(info.title[+!zh])}">${escape(info.title[+zh])}</title>
  <meta name="description" ${attr("content",info.description)}>
  <link rel="canonical" ${attr("href",urls)}>
  <link rel="alternate" hreflang="en" href="${urls[0]}">
  <link rel="alternate" hreflang="zh-Hans" href="${urls[1]}">
  <link rel="alternate" hreflang="x-default" href="${urls[0]}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="boldlet">
  <meta property="og:locale" ${attr("content",["en_US","zh_CN"])}>
  <meta property="og:locale:alternate" ${attr("content",["zh_CN","en_US"])}>
  <meta property="og:title" ${attr("content",info.title)}>
  <meta property="og:description" ${attr("content",info.description)}>
  <meta property="og:url" ${attr("content",urls)}>
  <meta property="og:image" ${attr("content",image)}>
  <meta property="og:image:width" content="1280">
  <meta property="og:image:height" content="640">
  <meta property="og:image:alt" ${attr("content",alt)}>
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="icon.png">
  <script src="routes.js"></script>
  <script src="display.js"></script>`;
}

function emphasis(text,ranges) {
  let from = 0, html = "";
  for (const [a,b] of ranges) {
    html += escape(text.slice(from,a)) + `<b data-boldlet-ink>${escape(text.slice(a,b))}</b>`;
    from = b;
  }
  return html + escape(text.slice(from));
}

function home(story,zh) {
  const passage = story.paragraphs.map(({text,variants}) => `<p>${emphasis(text,variants.groups)}</p>`).join("\n");
  return read("web/index.html")
    .replace("<!-- github-mark -->", octicons["mark-github"].toSVG({width:20,height:20}))
    .replace("<!-- passage -->",passage)
    .replace(">Fiction</span>",zh?">小说</span>":">Fiction</span>")
    .replace("The last ferry</h2>",escape(story.title)+"</h2>")
    .replace("</section>",`<noscript><p class="fallback">${zh
      ? "boldlet 按词组加粗英文。打开试读对比，查看整词和词首加粗的区别。"
      : "boldlet groups words into phrases. Compare styles to see the same sentence with whole words or word starts in bold."}</p></noscript></section>`)
    .replace("<!-- lesson -->",read("web/lesson.html").trim());
}

function guide(zh) {
  const install = zh ? "添加到 Chrome" : "Add boldlet to Chrome";
  const locale = zh ? "zh-CN" : "en-US";
  const instructions = zh ? [
    "下载并解压 boldlet。打开 <code>chrome://extensions</code>，开启<span>「开发者模式」</span>。",
    "点击<span>「加载未打包的扩展程序」</span>，选择包含 manifest.json 的文件夹。"
  ] : [
    "Download and unzip boldlet. Open <code>chrome://extensions</code> and turn on Developer mode.",
    "Click Load unpacked and choose the folder containing manifest.json."
  ];
  const offline = zh
    ? "刷新英文文章，点击工具栏图标或网页边缘的 b 调整设置。按 Option+R 或 Alt+R 应用设置。在阅读器的「排版」里调整字体、间距和背景。"
    : "Refresh an English article. Open the toolbar icon or floating b to change your settings. Press Option+R or Alt+R to apply them. For type, spacing and background, choose Appearance in the reader.";
  return read("extension/guide.html")
    .replace('href="./"','href="index.html#appearance"')
    .replace('tabindex="-1"></h1>',`tabindex="-1">${install}</h1>`)
    .replace('<div id="instructions"></div>',`<div id="instructions">${instructions.map(line => "<p>"+line+"</p>").join("")}<noscript><p>${offline}</p></noscript></div>`)
    .replace("https://github.com/BeastOrange/boldlet/releases/latest",download)
    .replace('rel="noopener" hidden>', 'rel="noopener">')
    .replace('<span></span><svg',`<span>${zh?"下载安装包":"Get the ZIP"}</span><svg`)
    .replace('href="compare.html"></a>',`href="compare.html">${zh?"试读对比":"Compare styles"}</a>`)
    .replace("</section>", "</section></div>")
    .replace('<section class="copy" aria-labelledby="step">',`<div class="copy">
      <section class="edge-setup" aria-labelledby="edge-store">
        ${edgeLink()}
        <p data-zh="在商店选「获取」，再选「添加扩展」。">In Microsoft Edge Add-ons, select Get, then Add extension.</p>
      </section>
      <section aria-labelledby="step">`)
    .replace('</main>',`<figure class="install-shot">
      <div class="bar" aria-hidden="true">
        <span class="lights"><i></i><i></i><i></i></span>
        <span>chrome://extensions</span>
      </div>
      <picture>
        <source media="(max-width:600px) and (prefers-color-scheme:dark)" srcset="guide/install-small-night-${locale}.png">
        <source media="(max-width:600px)" srcset="guide/install-small-${locale}.png">
        <source media="(prefers-color-scheme:dark)" srcset="guide/install-night-${locale}.png">
        <img loading="lazy" src="guide/install-${locale}.png" alt="${zh?"Chrome 扩展程序页面的开发者模式与加载按钮":"Developer mode and Load unpacked in Chrome"}">
      </picture>
    </figure></main>`);
}

function compare(story,zh) {
  const text = story.paragraphs[0].text.split(". ")[0]+".";
  const labels = [["Original","原文"],["Phrases","词组"],["Words","整词"],["Word starts","词首"]];
  const variants = ["plain",...Boldlet.modes].map((mode,i) => {
    const ranges = i ? BoldletEmphasis.ranges(text,{mode}) : [];
    const [en,cn] = labels[i];
    return `<section>
      <h3 id="style-${mode}" data-zh="${cn}">${en}</h3>
      <p class="prose" lang="en">${emphasis(text,ranges)}</p>
      <a class="btn" data-local href="index.html?style=${mode}#appearance" aria-describedby="style-${mode}" data-zh="试读文章">Read a passage</a>
    </section>`;
  });
  return read("extension/compare.html")
    .replaceAll('href="guide.html"','href="index.html"')
    .replace('id="back" href="index.html"></a>',`id="back" href="index.html">${zh?"返回展示页":"Back to demo"}</a>`)
    .replace('id="step"></h1>',`id="step">${zh?"英文试读对比":"Compare English reading styles"}</h1>`)
    .replace('tabindex="-1"></h2>',`tabindex="-1">${zh?"哪些词值得加粗？":"Which words should stand out?"}</h2>`)
    .replace("</main>",read("web/styles.html").replace("<!-- variants -->",variants.join("\n"))+"</main>");
}

function info(page) {
  const speech = page === "connected-speech";
  const content = read("web/"+page+".html").replace(/<dt lang="en">([^<]+)<\/dt>/g, (_,text) => {
    const ranges = BoldletSpeech.ranges(text);
    let from = 0, html = "";
    for (const [a,b] of ranges) {
      html += escape(text.slice(from,a))+"<u>"+escape(text.slice(a,b))+"</u>";
      from = b;
    }
    return '<dt lang="en">'+html+escape(text.slice(from))+"</dt>";
  });
  return read("web/info.html")
    .replace("<!-- content -->",content.trim())
    .replace("<!-- tool-scripts -->",speech ? '<script defer src="core.js"></script>\n  <script defer src="speech.js"></script>' : "")
    .replace("<!-- related -->",speech ? '<a data-local href="privacy.html" data-zh="隐私">Privacy</a>' :
      '<a data-local href="connected-speech.html" data-zh="英语连读">Connected speech</a>');
}

export function writePages(dest,base,story) {
  const urls = [];
  for (const page of Object.keys(pages)) {
    for (const zh of [false,true]) {
      const template = page === "index" ? home(story,zh) : page === "guide" ? guide(zh) :
        page === "compare" ? compare(story,zh) : info(page);
      const lang = zh ? "zh-CN" : "en";
      const html = template
        .replace('<html lang="en"',`<html lang="${lang}"`)
        .replace('  <script src="display.js"></script>',"  <!-- site-head -->")
        .replace(/  <title>.*<\/title>\n/,"")
        .replace("<!-- site-head -->",head(base,page,zh))
        .replace("<!-- install-links -->",installLinks)
        .replace("<!-- edge-store -->",edgeLink())
        .replace("</head>",'  <link rel="stylesheet" href="routes.css">\n</head>')
        .replace(/data-zh="([^"]*)"([^>]*)>([^<]*)</g,(_,cn,attrs,en) =>
          `data-other="${zh ? en : cn}"${attrs}>${zh ? cn : en}<`)
        .replace(/href="([\w-]+)\.html([#?][^"]*)?"/g,(_,entry,suffix="") =>
          `href="${file(entry,zh)}${suffix}"`)
        .replace('<div class="display-tools"></div>',`<div class="display-tools"><a href="${file(page,!zh)}" lang="${zh?"en":"zh-CN"}">${zh?"English":"中文"}</a></div>`);
      if (!html.includes('rel="canonical"') || html.includes("<!-- site-") || html.includes("data-zh=")) {
        throw new Error("Unfilled page template for "+page);
      }
      writeFileSync(dest+"/"+file(page,zh),html);
      urls.push(`  <url><loc>${escape(canonical(base,page,zh))}</loc></url>`);
    }
  }
  writeFileSync(dest+"/sitemap.xml",`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`);
}
