// Capture the same fonts, emphasis and word boundaries the reader draws.
// Only reviewed PNGs are checked in. A normal site build needs no browser.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";

const dest = resolve("output/docs");
mkdirSync(dest, { recursive: true });
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH, channel:"chromium" });
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <link href="ui.css" rel="stylesheet">
  <script>globalThis.BoldletUI={};</script>
  <script src="vendor/english.js"></script><script src="vendor/tagger.js"></script>
  <script src="emphasis.js"></script><script src="core.js"></script><script src="speech.js"></script>
  <style>
    :root,body{background:transparent}
    body{display:grid;justify-items:start;gap:16px;padding:4px}
    #name{font-size:120px;line-height:.9;padding:.12em .07em 0 .04em}
    #sample{display:grid;width:880px;grid-template-columns:1fr 1fr;background:var(--paper);padding-block:34px 32px}
    section{padding-inline:36px}
    section+section{border-inline-start:var(--hair)}
    .label{font:500 15px/1.4 var(--ui);color:var(--muted);margin-bottom:20px}
    p{font:400 26px/1.42 var(--book);letter-spacing:-.006em;text-wrap:balance}
    #sample.small{width:376px;grid-template-columns:auto;padding:25px}
    .small section{padding:0}
    .small section+section{border:none;border-block-start:var(--hair);margin-top:19px;padding-top:20px}
    .small .label{margin-bottom:13px}
    .small p{font-size:23px;line-height:1.4}
    #cover{position:absolute;inset:0 auto auto 0;background:var(--paper);width:640px;height:320px;display:none;flex-direction:column;padding:0 38px}
    #cover.active{display:flex}
    #cover [data-boldlet-ink]{white-space:nowrap}
    #cover header{height:82px;border-bottom:var(--hair)}
    #cover .brand{font-size:38px}
    #cover .label{margin:0;font-weight:400}
    #cover p{flex:1;display:grid;align-content:center;font-size:34px;line-height:1.35;padding-bottom:6px}
    #cover.speech p{font-size:42px}
    #cover dl{display:grid;grid-template-columns:1fr auto;align-items:baseline;align-content:space-evenly;flex:1;margin:0;padding:4px 0 8px}
    #cover dd{margin:0;font:400 38px/1.2 var(--book);letter-spacing:-.006em;white-space:nowrap}
  </style></head>
  <body>
  <div id="name" class="brand"><b>bold</b>let</div>
  <div id="sample">
    <section><div class="label" id="before"></div><p id="original"></p></section>
    <section><div class="label" id="after"></div><p id="marked" class="prose"></p></section>
  </div>
  <div id="cover">
    <header class="between"><div class="brand"><b>bold</b>let</div><div class="label"></div></header>
    <p><span class="prose"></span></p>
  </div>
  </body></html>`;

try {
  const tab = await browser.newPage({ viewport:{width:940,height:1100},deviceScaleFactor:2,reducedMotion:"reduce" });
  await tab.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== "https://boldlet.test") return route.abort();
    if (url.pathname === "/") return route.fulfill({contentType:"text/html",body:html});
    return route.fulfill({path:resolve("extension",url.pathname.slice(1))});
  });
  await tab.goto("https://boldlet.test/");
  const text = JSON.parse(readFileSync("extension/passages.json","utf8"))[0].paragraphs[0].split(". ")[0]+".";
  const dict = JSON.parse(readFileSync("extension/vendor/sounds.json","utf8"));
  await tab.evaluate(async ({text, dict}) => {
    BoldletSpeech.init(dict);
    const {mode,strength} = Boldlet.defaults;
    const ink = BoldletEmphasis.ranges(text,{mode});
    const pen = BoldletSpeech.ranges(text);
    document.querySelector("#original").textContent = text;
    document.querySelector("#marked").append(Boldlet.fragment(text,ink,strength,pen));
    await document.fonts.ready;
  }, {text,dict});
  const snap = async (id,file) => tab.locator(id).screenshot({path:dest+"/"+file+".png",omitBackground:true});
  assert.equal(await tab.locator("#marked").textContent(),text);
  assert.ok(await tab.locator("#marked [data-boldlet-sound]").count());
  assert.ok(await tab.locator("#marked [data-boldlet-ink]").count());
  assert.ok(await tab.evaluate(() => document.fonts.check("26px Newsreader")));
  for (const paper of ["cream","night"]) {
    const dark = paper === "night";
    await tab.evaluate(dark => document.documentElement.dataset.paper=dark?"night":"white",dark);
    await snap("#name",dark?"wordmark-dark":"wordmark");
    await tab.evaluate(paper => document.documentElement.dataset.paper=paper,paper);
    for (const language of ["en","zh"]) {
      await tab.evaluate(zh => {
        document.querySelector("#before").textContent = zh?"原文":"Original";
        document.querySelector("#after").textContent = zh?"词组加粗与连读提示":"Phrases and connected speech";
      },language === "zh");
      for (const small of [false,true]) {
        await tab.locator("#sample").evaluate((el,value) => el.classList.toggle("small",value),small);
        const [original,marked] = await tab.locator("#sample p").evaluateAll(nodes => nodes.map(n => n.clientHeight));
        assert.equal(original,marked);
        await snap("#sample","ferry-"+language+(dark?"-dark":"")+(small?"-small":""));
      }
    }
  }
  async function cover(name) {
    assert.ok(await tab.locator("#cover").evaluate(el =>
      el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth));
    const png = await snap("#cover",name);
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1280,640]);
    assert.ok(statSync(dest+"/"+name+".png").size < 1_000_000);
  }
  for (const speech of [false,true]) {
    for (const language of ["en","zh"]) {
      const name = "share-"+(speech?"speech-":"")+language;
      await tab.evaluate(({speech,zh}) => {
        document.documentElement.dataset.paper = speech?"night":"cream";
        document.querySelector("#cover").classList.add("active");
        document.querySelector("#cover").classList.toggle("speech",speech);
        document.querySelector("#cover .label").textContent = speech
          ? (zh?"英语连读与省音":"Connected speech in English")
          : (zh?"Chrome 英文阅读插件":"English reading for Chrome");
        const sample = document.querySelector("#cover .prose");
        const line = "The rescue team sent support to a small town last night.";
        if (speech) sample.replaceChildren(Boldlet.fragment(line,[],"balanced",BoldletSpeech.ranges(line)));
        else sample.replaceChildren(...document.querySelector("#marked").cloneNode(true).childNodes);
        for (const link of sample.querySelectorAll("[data-boldlet-sound]")) {
          link.style.setProperty("white-space","nowrap","important");
        }
      },{speech,zh:language==="zh"});
      assert.ok(await tab.locator("#cover [data-boldlet-sound]").count());
      assert.ok(await tab.locator("#cover [data-boldlet-sound]").evaluateAll(links =>
        links.every(link => link.getClientRects().length === 1)));
      await cover(name);
    }
  }
  // Keep all four readings together when a link is shared without its surrounding post.
  for (const language of ["en","zh"]) {
    const variants = await tab.evaluate(zh => {
      document.documentElement.dataset.paper = "cream";
      const card = document.querySelector("#cover");
      card.classList.remove("speech");
      card.querySelector("header .label").textContent = zh?"同一句话的四种排版":"One sentence, four reading styles";
      const labels = zh?["原文","词组","整词","词首"]:["Original","Phrases","Words","Word starts"];
      const line = "The last ferry slipped away.";
      const list = document.createElement("dl");
      ["plain","groups","words","starts"].forEach((mode,i) => {
        const term = document.createElement("dt");
        term.className = "label";
        term.textContent = labels[i];
        const sample = document.createElement("dd");
        sample.className = "prose";
        const ranges = i ? BoldletEmphasis.ranges(line,{mode}) : [];
        sample.append(Boldlet.fragment(line,ranges,"balanced"));
        list.append(term,sample);
      });
      card.lastElementChild.replaceWith(list);
      return Array.from(list.querySelectorAll("dd"),el => ({
        text:el.textContent, marked:Array.from(el.querySelectorAll("[data-boldlet-ink]"),b => b.textContent),
      }));
    },language === "zh");
    assert.equal(new Set(variants.map(v => v.text)).size,1);
    assert.deepEqual(variants.map(v => v.marked),[[],["last ferry","slipped away"],["ferry","slipped"],["last","fer","slip","away"]]);
    await cover("share-compare-"+language);
  }
  console.log("Captured 10 README images and 6 social previews under "+dest);
} finally {
  await browser.close();
}
