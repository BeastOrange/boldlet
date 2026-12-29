// Inspect every generated route without a network connection. The host and
// subdirectory differ from the advertised canonical URLs on purpose.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { letterLines } from "./display.mjs";
import { siteBase } from "../scripts/pages.mjs";

const root = resolve("dist/site");
const output = resolve(process.env.BOLDLET_OUTPUT || "output/playwright","discovery");
mkdirSync(output,{recursive:true});
const host = "https://boldlet.test/preview/";
const base = siteBase(process.env.BOLDLET_SITE_URL).href;
const pairs = [
  ["index.html","zh.html"], ["guide.html","guide-zh.html"], ["compare.html","compare-zh.html"],
  ["connected-speech.html","connected-speech-zh.html"], ["privacy.html","privacy-zh.html"],
];
const files = pairs.flat();
const edgeStore = "https://microsoftedge.microsoft.com/addons/detail/hkekhkdclfbgbngdoicajlmpdkjhdhhn";
const hosted = file => file === "index.html" ? "" : file;
const papers = [
  "https://www.sciencedirect.com/science/article/pii/0010028574900152",
  "https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2022.845590/full",
  "https://onlinelibrary.wiley.com/doi/abs/10.1111/ijal.12141",
  "https://files.eric.ed.gov/fulltext/EJ1015754.pdf",
  "https://pubmed.ncbi.nlm.nih.gov/38723450/",
];
for (const readme of ["README.md", "README.zh-CN.md"]) {
  const text = readFileSync(readme, "utf8");
  for (const url of papers) assert.ok(text.includes(url), readme + " is missing " + url);
}
for (const file of ["README.md","README.zh-CN.md","docs/guide.md","docs/guide.zh-CN.md"]) {
  assert.ok(readFileSync(file,"utf8").includes(edgeStore),file+" must link to the published Edge extension");
}
assert.deepEqual(readdirSync(root).filter(file => file.endsWith(".html")).sort(),[...files].sort());
for (const invalid of ["http://test/","https://test/?x","https://test/#a","https://user@test/"]) {
  assert.throws(() => siteBase(invalid));
}
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,channel:"chromium"});
const findings = [], requests = [], errors = [];
let dictionary = "normal", resume;
async function inspect(page) {
  return page.evaluate(() => {
    const value = selector => document.querySelector(selector)?.content;
    const og = key => value('meta[property="og:'+key+'"]');
    const all = selector => [...document.querySelectorAll(selector)];
    return {
      lang:document.documentElement.lang, title:document.title, description:value("meta[name=description]"),
      canonical:all('link[rel=canonical]').map(link => link.href),
      alternates:Object.fromEntries(all("link[hreflang]").map(link => [link.hreflang,link.href])),
      og:[og("title"), og("description"), og("url"), og("locale")],
      image:og("image"), alt:og("image:alt"), card:value("meta[name='twitter:card']"),
      h1:all("h1").map(node => node.textContent.trim()),
      main:document.querySelector("main").innerText.trim().length,
      anchors:all("a[href]").map(a => a.href),
      store:all("a[href*='microsoftedge.microsoft.com']").map(a => ({
        href:a.href, external:a.target==="_blank" && a.relList.contains("noopener") && a.relList.contains("noreferrer"),
        local:a.hasAttribute("data-local"), label:a.textContent.trim()
      })),
      papers:all("#research a").map(a => a.href),
      lesson:document.querySelector("#lesson-title")?.textContent,
      paragraphs:all(".prose p").length,
    };
  });
}

async function checkWidth(page,file,width) {
  await page.setViewportSize({width,height:900});
  await page.evaluate(() => document.fonts.ready);
  const size = await page.evaluate(() => [document.documentElement.scrollWidth,innerWidth]);
  assert.equal(size[0],size[1],file+" exceeds "+width+"px by "+(size[0]-size[1]));
  if (await page.locator(".install-links").count()) {
    const fits = await page.locator(".install-links").evaluate(group => {
      const [chrome,edge] = Array.from(group.children, a => a.getBoundingClientRect());
      const tagline = document.querySelector('.identity > span');
      const wrapped = tagline && tagline.offsetHeight > parseFloat(getComputedStyle(tagline).lineHeight) + 1;
      return !wrapped && chrome.height === edge.height && chrome.top === edge.top && chrome.right < edge.left &&
        chrome.width > 40 && edge.width > 40 && edge.right <= innerWidth;
    });
    assert.ok(fits,file+" install links do not fit at "+width);
  }
  if (file === "index.html" || file === "zh.html") {
    const sentence = await page.locator(".lesson-line").evaluate(line => {
      const word = line.querySelector("strong").getBoundingClientRect();
      return word.height > 16 && word.width > 60 && line.scrollWidth <= line.clientWidth+1;
    });
    assert.ok(sentence,file+" example missing or clipped at "+width);
  }
}

async function openPage(options = {}) {
  const page = await browser.newPage({reducedMotion:"reduce",...options});
  page.setDefaultTimeout(5500);
  page.on("pageerror",e => errors.push(e.message));
  await page.route("**/*",async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.protocol === "file:") return route.continue();
    requests.push(url.href);
    const name = url.pathname.slice("/preview/".length) || "index.html";
    const file = resolve(root,name);
    if (!url.href.startsWith(host) || !file.startsWith(root+"/") || !existsSync(file) || request.method() !== "GET") {
      errors.push(url.href);
      return route.abort();
    }
    if (name === "sounds.js") {
      assert.equal(url.href,host+"sounds.js");
      if (dictionary === "fail") return route.abort();
      if (dictionary === "delay") await new Promise(resolve => {resume = resolve;});
    }
    return route.fulfill({path:file});
  });
  return page;
}

function assertMetadata(item,pair,zh) {
  const file = pair[+zh];
  const canonical = base+hosted(file);
  assert.equal(item.lang,zh?"zh-CN":"en",file);
  assert.deepEqual(item.canonical,[canonical]);
  assert.ok(item.title.includes("boldlet") && item.description.length >= 28,file);
  assert.deepEqual(item.alternates,{"en":base+hosted(pair[0]),"zh-Hans":base+pair[1],"x-default":base+hosted(pair[0])});
  assert.deepEqual(item.og,[item.title,item.description,canonical,zh?"zh_CN":"en_US"]);
  assert.equal(item.card,"summary_large_image");
  assert.ok(item.alt && item.image.startsWith(base));
  const preview = file.startsWith("compare") ? "compare-" : file.startsWith("connected-") ? "speech-" : "";
  assert.equal(item.image,base+"share-"+preview+(zh?"zh":"en")+".png");
  if (preview === "compare-") assert.ok(item.alt.includes(zh?"同一句话":"Compare plain text"));
  const png = readFileSync(resolve(root,item.image.slice(base.length)));
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1280,640]);
  assert.ok(png.length < 1_000_000);
  assert.equal(item.h1.length,1,file);
  assert.ok(item.h1[0].length && item.main > 60,file+" must be readable");
  assert.ok(item.anchors.length > 0,file);
  assert.equal(item.store.length,1,file+" should have one Edge store link");
  assert.equal(item.store[0].href,edgeStore,file);
  assert.ok(item.store[0].external && !item.store[0].local,file+" must not forward reading preferences");
  assert.match(item.store[0].label,zh ? /安装到 Edge/ : /Get for Edge/,file);
  if (["index.html","guide.html"].includes(pair[0])) {
    assert.match(item.title,/Edge/);
    assert.match(item.title,/Chrome/);
  }
  if (pair[0] === "index.html") {
    assert.match(item.lesson, zh ? /先读懂，再练速度/ : /meaning first, then speed/i);
    assert.deepEqual(item.papers,papers);
  }
  for (const href of item.anchors) {
    if (!href.startsWith(host)) {
      if (href === edgeStore || (item.papers.includes(href) && papers.includes(href))) continue;
      assert.match(href,/^https:\/\/(github\.com|pubmed\.ncbi\.nlm\.nih\.gov|docs\.github\.com)\//);
      continue;
    }
    const target = new URL(href).pathname.slice("/preview/".length) || "index.html";
    assert.ok(existsSync(resolve(root,target)),file+" links to "+href);
  }
}

// The download link can be used before the deferred guide script arrives.
// The installation screenshot should already be legible at that point.
async function checkGuideStart() {
  for (const [name,locale,width] of [["guide.html","en-US",1280],["guide-zh.html","zh-CN",390]]) {
    const dark = locale === "en-US";
    const page = await openPage({viewport:{width,height:900},colorScheme:dark?"dark":"light"});
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await page.route("**/guide.js",async route => { await gate; await route.fallback(); });
    try {
      await page.goto(host+name,{waitUntil:"commit"});
      await page.locator("#download").waitFor();
      await page.locator(`a[href="${edgeStore}"]`).waitFor();
      assert.equal(await page.locator("#next").isVisible(),false,"an empty Next button is not actionable");
      const shot = page.locator("main img:visible").first();
      await shot.waitFor();
      const path = await shot.evaluate(async img => { await img.decode(); return img.currentSrc; });
      assert.ok(path.endsWith("install"+(width<=600?"-small":"")+(dark?"-night":"")+"-"+locale+".png"));
      const before = await shot.boundingBox();
      await page.screenshot({path:output+"/"+locale+"-before-guide.png",fullPage:true});
      release();
      await page.locator(".window[data-step=install]").waitFor();
      await page.locator(".window .capture").evaluate(img => img.decode());
      assert.equal(await page.locator("main img:visible").count(),1);
      assert.equal(await shot.evaluate(img => img.currentSrc),path);
      const after = await shot.boundingBox();
      for (const key of ["width","height","x","y"]) {
        assert.ok(Math.abs(before[key]-after[key]) < 1, name+" screenshot shifted on "+key);
      }
      assert.equal(await page.locator("#next").getAttribute("href"),"#action");
    } finally {
      release();
      await page.close();
    }
  }
}

async function checkPages(javaScriptEnabled) {
  for (const pair of pairs) for (const zh of [false,true]) {
    const name = pair[+zh];
    const page = await openPage({javaScriptEnabled,locale:zh?"en-US":"zh-CN",colorScheme:zh?"light":"dark"});
    const start = requests.length;
    await page.goto(host+hosted(name));
    if (javaScriptEnabled) await page.locator("[data-theme=system]").waitFor();
    const item = await inspect(page);
    assertMetadata(item,pair,zh);
    if (pair[0] !== "compare.html") assert.ok(await page.locator(`a[href="${edgeStore}"]`).isVisible(),name);
    if (!["guide.html","compare.html"].includes(pair[0])) {
      const chrome = page.locator("#get");
      assert.ok(await chrome.isVisible(),name);
      assert.match(await chrome.innerText(), /Chrome/);
      assert.equal(new URL(await chrome.getAttribute("href"),host).pathname, "/preview/"+pairs[1][+zh]);
    }
    if (!javaScriptEnabled) {
      assert.ok(item.anchors.includes(host+pair[+!zh]),name+" needs a language link");
      assert.equal(await page.locator("[data-theme]").count(),0);
      if (pair[0]==="compare.html") assert.equal(await page.locator(".comparison section").count(),4);
      if (pair[0]==="guide.html") assert.ok(await page.locator("#download").isVisible());
    }
    if (pair[0]==="guide.html") {
      const download = await page.locator("#download").getAttribute("href");
      assert.match(download,/^https:\/\/github\.com\/BeastOrange\/boldlet\/releases\/download\/v([\d.]+)\/boldlet-\1\.zip$/);
      for (const readme of ["README.md","README.zh-CN.md"]) {
        assert.ok(readFileSync(readme,"utf8").includes(download),readme+" links to a different release");
      }
    }
    if (pair[0]==="index.html") {
      await page.evaluate(() => document.fonts.ready);
      assert.equal(requests.slice(start).filter(url => url.endsWith("/newsreader.woff2")).length,1);
      assert.equal(item.paragraphs,3);
      assert.match(item.h1[0],/boldlet/i);
      const research = page.locator("#research");
      assert.equal(await research.evaluate(node => node.open),false);
      await research.locator("summary").click();
      await research.locator("a").first().waitFor();
      assert.equal(await research.locator('a[target="_blank"][rel~="noopener"][rel~="noreferrer"]').count(),5);
      assert.match(await research.innerText(),zh ? /没有直接/ : /did not test/);
      assert.equal(await page.locator("#lesson-steps").isVisible(),javaScriptEnabled);
      for (const width of [320,390,768,781,1120]) {
        await checkWidth(page,name,width);
        if (!javaScriptEnabled) {
          const hint = await page.locator(".lesson noscript").boundingBox();
          const row = await research.locator("li").first().boundingBox();
          assert.ok(hint.y+hint.height < row.y,"reading hint overlaps research at "+width);
        }
      }
      await research.locator("summary").click();
      for (const alternate of pairs.slice(1)) assert.ok(item.anchors.includes(host+alternate[+zh]),alternate[+zh]);
    }
    if (pair[0]==="connected-speech.html") {
      assert.deepEqual(await page.locator("dt u").allTextContents(),["t t","t n"]);
      assert.equal(await page.locator("#practice").isVisible(),javaScriptEnabled);
    }
    findings.push({name,js:javaScriptEnabled,heading:item.h1[0],main:item.main,paragraphs:item.paragraphs,title:item.title,description:item.description});
    for (const width of [320,360,390,601,768,781,991,1041,1120]) {
      await checkWidth(page,name,width);
      if (width===1120 || width===390) {
        await page.screenshot({path:output+"/"+name.split(".")[0]+(javaScriptEnabled?"":"-static")+"-"+width+".png",fullPage:true});
      }
    }
    if (javaScriptEnabled) {
      await page.locator("[data-lang="+(zh?"en":"zh")+"]").click();
      assert.equal(page.url(),host+hosted(pair[+!zh]));
      assertMetadata(await inspect(page),pair,!zh);
      await page.reload();
      assertMetadata(await inspect(page),pair,!zh);
    }
    await page.close();
  }
  const subset = findings.filter(x => x.js === javaScriptEnabled);
  for (const key of ["title","description"]) assert.equal(new Set(subset.map(item => item[key])).size,files.length);
  console.log(files.length,"routes with JS",javaScriptEnabled?"enabled":"disabled");
}

async function checkOfflineLesson() {
  const page = await openPage({reducedMotion:"no-preference",viewport:{width:1120,height:840}});
  const $ = selector => page.locator(selector);
  const url = pathToFileURL(root+"/zh.html").href;
  const failures = [];
  page.on("requestfailed",request => failures.push(request.url()));
  await page.goto(url);
  await $("#emphasis-toggle").waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await page.evaluate(() => [...document.fonts].some(face =>
    face.family === "Newsreader" && face.status === "loaded")));
  assert.deepEqual(failures,[]);

  const playback = $(".playback");
  const sentence = async () => (await $(".lesson-line").innerText()).replace(/\s+/g," ").trim();
  const geometry = () => page.evaluate(() => [".lesson-line strong","#appearance",".prose"].map(selector => {
    const { x,y,width,height } = document.querySelector(selector).getBoundingClientRect();
    return [x,y,width,height];
  }));
  const bounds = await geometry();
  const original = await $(".prose").innerText();
  assert.equal(await playback.getAttribute("data-action"),"pause");
  assert.equal(await sentence(),"The ferry slipped away at dusk.");
  await page.waitForFunction(() => document.getAnimations().some(a => a.animationName === "read-pass" && a.currentTime > 100));
  await playback.click();
  const progress = () => page.evaluate(async () => {
    const clock = document.getAnimations().find(a => a.animationName === "read-pass");
    if (!clock) return null;
    await clock.ready;
    return clock.currentTime;
  });
  const elapsed = await progress();
  assert.ok(elapsed > 0,"pause should retain the progress line");
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await progress(),elapsed);
  await playback.press("Space");
  assert.ok(await progress() >= elapsed);
  await $('#lesson[data-step="1"]').waitFor({timeout:8000});
  assert.deepEqual(await geometry(),bounds);
  await $('#lesson[data-step="2"] .playback[data-action="replay"]').waitFor({timeout:8000});
  await page.waitForFunction(() => !document.querySelector("#lesson").getAnimations({subtree:true}).length);
  assert.equal(await sentence(),"My guest slipped away early.");
  assert.deepEqual(await geometry(),bounds);
  assert.equal(await $(".prose").innerText(),original);
  await playback.press("Space");
  assert.equal(await $("#lesson").getAttribute("data-step"),"0");
  await $("#research summary").press("Enter");
  await $("#research[open] a").first().waitFor();
  assert.equal(await playback.getAttribute("data-action"),"play");
  await $("[data-lang=en]").click();
  assert.match(await $("#research[open]").innerText(),/Repeated reading/);
  await page.emulateMedia({reducedMotion:"reduce"});
  await playback.waitFor({state:"hidden"});
  await $('#lesson-steps [aria-pressed]').last().press("Space");
  assert.equal(await sentence(),"My guest slipped away early.");
  assert.equal(await $("#lesson").evaluate(node => node.getAnimations({subtree:true}).length),0);
  await $("#research summary").press("Enter");
  assert.equal(await $("#research[open]").count(),0);
  await page.goto(url+"#research");
  await $("#research[open] summary").waitFor();
  assert.ok(await playback.isHidden());
  assert.deepEqual(failures,[]);
  console.log("Checked offline fonts, playback, keyboard, reduced motion and research on file://");
  await page.close();
}

async function checkStyles() {
  const page = await openPage({ viewport:{width:390,height:844} });
  const $ = selector => page.locator(selector);
  await page.goto(host+"zh.html");
  await $("[data-modal=why]").click();
  await $("dialog .example-link").click();
  await $("#styles:target .evidence").waitFor();
  assert.equal(new URL(page.url()).hash,"#styles");
  await $("[data-lang=en]").click();
  assert.equal(page.url(),host+"compare.html#styles");
  assert.match(await $("#styles h2").innerText(),/four reading styles/);
  for (const width of [320,390,600,601,768,1120]) {
    await checkWidth(page,"styles",width);
    const paragraphs = await $("#styles .prose").all();
    const lines = await Promise.all(paragraphs.map(p => p.evaluate(letterLines)));
    for (const actual of lines.slice(1)) assert.deepEqual(actual,lines[0],"line breaks at "+width);
    await $("#styles").screenshot({path:output+"/styles-"+width+".png"});
  }
  assert.equal(new Set(await $("#styles section p").allTextContents()).size,1);
  assert.equal(await $("#styles section").count(),4);
  await $("#resume").click();
  await $("#styles").waitFor({state:"hidden"});
  await $("#show-styles").click();
  await $("#styles").waitFor();
  for (const mode of ["plain","groups","words","starts"]) {
    await page.goto(host+"compare-zh.html#styles");
    const link = $('#styles a[href*="style='+mode+'"]');
    await link.click();
    await $("#emphasis-toggle").waitFor();
    assert.equal(await $("#emphasis-toggle").isChecked(),mode !== "plain");
    if (mode !== "plain") assert.equal(await $("[name=mode]:checked").inputValue(),mode);
    assert.equal(await $("html").getAttribute("lang"),"zh-CN");
    assert.equal(await $("#customize").getAttribute("aria-expanded"),"true");
  }
  await page.close();
}

async function checkTool(disk) {
  const page = await openPage({viewport:{width:390,height:844}});
  const $ = selector => page.locator(selector);
  const url = disk ? pathToFileURL(root+"/connected-speech.html").href : host+"connected-speech.html";
  await page.goto(url);
  await $("#check").waitFor();
  const start = requests.length;
  if (!disk) {
    await $("#sentence").fill("中文 support to");
    await $("#check").click();
    assert.match(await $("#feedback").textContent(),/English/);
    assert.ok(requests.slice(start).every(url => url === host+"icon.png"));
    await $("#example").click();
    dictionary = "fail";
    await $("#check").click();
    await $("#feedback").getByText(/Try again/).waitFor();
    dictionary = "delay";
    const started = page.waitForRequest(host+"sounds.js");
    await $("#check").click();
    await started;
    await $("#sentence").fill("Changed before the dictionary arrived.");
    resume();
    await page.waitForFunction(() => !document.querySelector("#check").disabled);
    assert.ok(await $("#result").isHidden());
    dictionary = "normal";
    await $("#example").click();
  }
  await $("#check").click();
  await $("#result").waitFor();
  assert.deepEqual(await $("#tips dt").allTextContents(),["stopped talking","black cat","passed by"]);
  assert.deepEqual(await $("#reading [data-boldlet-sound]").allTextContents(),["ed t","ck c","ed b"]);
  await $("[data-lang=zh]").click();
  assert.match(await $("#tips").innerText(),/一次/);
  await $("[data-theme=dark]").click();
  await page.screenshot({path:output+"/cues-zh-dark.png",fullPage:true});
  await checkWidth(page,"cue labels",1120);
  assert.ok(await $("#tips dt").evaluateAll(nodes => nodes.every(node =>
    node.clientHeight < parseFloat(getComputedStyle(node).lineHeight) * 1.5)));
  await $("#edit").click();
  await $("#sentence").fill("Do you send support to cities?");
  await $("#check").click();
  assert.deepEqual(await $("#tips dt").allTextContents(),["send support","support to"]);
  assert.deepEqual(await $("#reading [data-boldlet-sound]").evaluateAll(nodes =>
    nodes.map(el => el.dataset.boldletSound)),["-d","t"]);
  await $("#edit").click();
  await $("#sentence").fill("that thing");
  await $("#check").click();
  assert.match(await $("#feedback").innerText(),/没有/);
  assert.ok(await $("#result").isHidden());
  const sample = "<b>localOnly</b> A black cat stopped talking.";
  await $("#sentence").fill(sample);
  await $("#check").click();
  assert.equal(await $("#reading").textContent(),sample);
  assert.equal(await $("#reading b").count(),0);
  assert.deepEqual(await $("#tips dt").allTextContents(),["black cat","stopped talking"]);
  assert.ok(!page.url().includes("localOnly"));
  assert.ok(!await page.evaluate(() => JSON.stringify([localStorage,sessionStorage]).includes("localOnly")));
  // Chromium may fetch the fixed favicon again on a language or theme change.
  if (!disk) assert.deepEqual(requests.slice(start).filter(url => url !== host+"icon.png"),
    [host+"sounds.js",host+"sounds.js"]);
  await $("a.forward").click();
  await $("#emphasis-toggle").waitFor();
  assert.ok(await $("[name=linking]").isChecked());
  assert.ok(await $(".prose [data-boldlet-sound]").count());
  assert.equal(await $("html").getAttribute("lang"),"zh-CN");
  await page.close();
  console.log("Checked speech, privacy and article handoff on",disk?"file://":"HTTPS");
}

try {
  const xml = readFileSync(root+"/sitemap.xml","utf8");
  const xmlPage = await openPage();
  const locs = await xmlPage.evaluate(xml => {
    const doc = new DOMParser().parseFromString(xml,"application/xml");
    if (doc.documentElement.namespaceURI !== "http://www.sitemaps.org/schemas/sitemap/0.9") throw Error("Invalid sitemap");
    return [...doc.querySelectorAll("loc")].map(el => el.textContent);
  },xml);
  assert.deepEqual(locs.sort(),files.map(file=>base+hosted(file)).sort());
  await xmlPage.close();
  await checkGuideStart();
  await checkPages(false);
  await checkPages(true);
  await checkOfflineLesson();
  assert.equal(requests.some(url => url.includes("sounds.js")),false,"tool dictionary must be opt-in");
  await checkStyles();
  await checkTool(false);
  await checkTool(true);
  assert.deepEqual(errors,[]);
  writeFileSync(output+"/checks.json",JSON.stringify(findings,null,2)+"\n");
  console.log("Checked all sitemap URLs, metadata, navigation and shares with no external requests.");
} finally { await browser.close(); }
