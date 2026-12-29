import { chooseFont, checkFontMenu } from "./font.mjs";
import { checkDemoDisplay, checkPaper, letterLines } from "./display.mjs";
import { checkGuide } from "./guide.mjs";
import { exerciseLines } from "./lines.mjs";
import { checkInkMotion } from "./ink-motion.mjs";
import { checkRecall } from "./recall.mjs";
import { compareStyles } from "./compare.mjs";
import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import "../extension/vendor/english.js";
import "../extension/vendor/tagger.js";
import "../extension/emphasis.js";
import "../extension/core.js";
import "../extension/speech.js";
BoldletSpeech.init(JSON.parse(await readFile("extension/vendor/sounds.json","utf8")));

const root = resolve("dist/site");
const out = resolve(process.env.BOLDLET_OUTPUT || "output/playwright");
await mkdir(out, {recursive:true});
const url = process.env.SITE_URL || "https://boldlet.test/demo/";
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH, channel:"chromium"});
const issues = [];
try {
  const page = await browser.newPage({viewport:{width:1440,height:960}, reducedMotion:"reduce"});
  page.on("pageerror", err => issues.push(err.message));
  page.on("response", r => { if (r.status() >= 400) issues.push(r.status() + " " + r.url()); });
  page.setDefaultTimeout(5500);
  if (!process.env.SITE_URL) await page.route("**/*", async route => {
    const name = new URL(route.request().url()).pathname.slice("/demo/".length) || "index.html";
    const file = resolve(root, name);
    if (!file.startsWith(root + "/")) return route.abort();
    await route.fulfill({path:file});
  });
  await page.goto(url + "?lang=en");
  const $ = selector => page.locator(selector);
  await $("#emphasis-toggle").waitFor();
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.evaluate(()=>document.fonts.check("400 23px Newsreader")),true);
  await checkFontMenu(page,"white","system");
  await page.screenshot({path:out+"/site-desktop.png",fullPage:true});
  await checkInkMotion(page,".prose");
  await exerciseLines(page,".prose",on=>$("[name=linking]").setChecked(on));
  const repository = "https://github.com/BeastOrange/boldlet";
  const edgeStore = "https://microsoftedge.microsoft.com/addons/detail/hkekhkdclfbgbngdoicajlmpdkjhdhhn";
  const github = page.getByRole("link", {name:"GitHub", exact:true});
  for (const target of [repository,edgeStore]) {
    await page.context().route(target, route => route.fulfill({body:"External page",contentType:"text/html"}));
  }
  async function visitExternal(link,href) {
    assert.equal(await link.getAttribute("href"),href);
    const destination = page.waitForEvent("popup",{timeout:4000});
    await link.click();
    const tab = await destination;
    await tab.waitForURL(href,{timeout:4000});
    assert.equal(await tab.evaluate(()=>window.opener),null);
    assert.equal(await tab.evaluate(()=>document.referrer),"");
    await tab.close();
  }
  assert.ok(await github.locator(".octicon-mark-github").isVisible());
  await visitExternal(github,repository);
  await visitExternal(page.getByRole("link",{name:"Get for Edge"}),edgeStore);
  await checkRecall(page,out);
  const wordLines = () => $(".prose").evaluate(letterLines);
  await checkDemoDisplay(page, out, wordLines);
  for (const width of [1440,1024,941,820,781,768,601,560,390,320]) {
    await page.setViewportSize({width,height:900});
    assert.ok(await page.evaluate(()=>document.body.scrollWidth <= innerWidth),"English overflow at "+width);
  }
  await page.setViewportSize({width:1440,height:960});
  const samples = JSON.parse(await readFile("extension/passages.json"));
  for (let i=0;i<samples.length;i++) {
    const story = samples[i];
    assert.equal(await $("#story-title").textContent(), story.title);
    const baseline = await wordLines();
    const speech = $("[name=linking]");
    const marks = $(".prose [data-boldlet-sound]");
    assert.equal(await speech.isChecked(),false);
    assert.equal(await marks.count(),0);
    const expectedJoins = story.paragraphs.slice(0,3).flatMap(p =>
      BoldletSpeech.ranges(p).map(([a,b,code]) => [p.slice(a,b),code]));
    const originalRows = await $(".prose p").elementHandles();
    assert.ok(expectedJoins.length > 0);
    await speech.check();
    assert.ok((await Promise.all(originalRows.map(p => p.evaluate(el=>el.isConnected)))).every(Boolean));
    assert.deepEqual(await marks.evaluateAll(els => els.map(el=>[el.textContent,el.dataset.boldletSound])), expectedJoins);
    assert.deepEqual(await wordLines(),baseline,"Blue marks changed the line breaks");
    if (i === 0) {
      const tt = $(".prose [data-boldlet-sound=t]").first();
      assert.equal(await tt.textContent(),"t t");
      assert.match(await tt.getAttribute("title"), /release once/);
      for (const paper of ["cream","night","white"]) {
        await $("[name=paper][value="+paper+"]").check();
        await checkFontMenu(page,paper,paper === "night" ? "dark" : "light");
        assert.ok(await marks.evaluateAll(els => els.every(el =>
          getComputedStyle(el).backgroundImage.includes("rgb(10, 132, 255)"))));
      }
      await $("[data-lang=zh]").click();
      assert.equal(await speech.isChecked(),true);
      assert.match(await tt.getAttribute("title"), /一次/);
      await $("[data-lang=en]").click();
      await $("[name=strength][value=strong]").click();
      assert.ok(await marks.count() > 0);
    }
    await speech.uncheck();
    assert.ok((await Promise.all(originalRows.map(p => p.evaluate(el=>el.isConnected)))).every(Boolean));
    assert.equal(await marks.count(),0);
    for (const mode of Boldlet.modes) {
      await $("[value="+mode+"]").click();
      const expected = story.paragraphs.slice(0,3).flatMap(p=>BoldletEmphasis.ranges(p,{mode}).map(([a,b]) => p.slice(a,b)));
      assert.ok(expected.length > 0);
      const weights = [];
      for (const strength of Boldlet.strengths) {
        await $("[value="+strength+"]").click();
        assert.deepEqual(await $(".prose span").allTextContents(), expected);
        weights.push(await $(".prose span").first().evaluate(n=>parseFloat(getComputedStyle(n).webkitTextStrokeWidth)));
      }
      assert.deepEqual(await wordLines(),baseline,"Line breaks changed in " + mode);
      assert.ok(weights[0] > 0 && weights[0] < weights[1] && weights[1] < weights[2]);
    }
    await $("#emphasis-toggle").click();
    assert.deepEqual(await wordLines(),baseline,"Line breaks changed in plain text");
    assert.equal(await $(".prose span").count(), 0);
    await speech.check();
    assert.deepEqual(await marks.allTextContents(), expectedJoins.map(([s]) => s));
    assert.equal(await $(".prose [data-boldlet-ink]").count(),0);
    assert.deepEqual(await wordLines(),baseline,"Sound-only marks changed wrapping");
    await speech.uncheck();
    assert.deepEqual(await $(".prose p").allTextContents(), story.paragraphs.slice(0,3));
    await $("#emphasis-toggle").click();
    await $("#next").click();
  }
  await $(".font-trigger").press("Enter");
  const activeFont = $(".font-option[data-highlighted]:focus");
  await activeFont.filter({hasText:"Newsreader"}).waitFor();
  await page.keyboard.press("ArrowDown");
  await activeFont.filter({hasText:"Georgia"}).waitFor();
  await page.keyboard.press("Enter");
  await page.waitForFunction(()=>document.querySelector(".font-trigger").innerText === "Georgia");
  await chooseFont(page, "Verdana");
  for(const name of ["size","line","letters","words"]) await $("[name="+name+"]").press("End");
  await $("[value=night]").click();
  await $("[data-lang=zh]").click();
  assert.equal(await $("html").getAttribute("lang"),"zh-CN");
  assert.equal(await $(".font-trigger").innerText(),"Verdana");
  assert.equal(await $("html").getAttribute("data-paper"),"night");
  assert.equal(await $(".prose").evaluate(n=>getComputedStyle(n).fontSize),"32px");
  for(const width of [1440,1024,941,820,781,768,601,560,390,320]) {
    await page.setViewportSize({width,height:900});
    assert.ok(await page.evaluate(()=>document.body.scrollWidth <= innerWidth),"overflow at "+width);
  }
  await page.setViewportSize({width:390,height:844});
  await $("#customize").click();
  await checkFontMenu(page,"night","dark");
  await $(".reset").click();
  await page.waitForFunction(()=>document.querySelector(".font-trigger").innerText === "Newsreader");
  await $("#customize").click();
  await page.screenshot({path:out+"/site-mobile.png"});
  await $("[data-modal=why]").click();
  await $("dialog[open]").waitFor();
  await page.keyboard.press("Escape");
  assert.ok(await github.locator(".octicon-mark-github").isVisible());
  await visitExternal(github,repository);
  await visitExternal(page.getByRole("link",{name:"安装到 Edge"}),edgeStore);
  await $("#get").click();
  await $("#download").waitFor();
  assert.ok((await $("#download").getAttribute("href")).includes("/boldlet/releases"));
  await visitExternal($("#edge-store"),edgeStore);
  for (const screen of ["install","action","launcher","reader"]) {
    await $(".window[data-step="+screen+"]").waitFor();
    assert.equal(await $("#edge-store").isVisible(),screen==="install");
    for (const width of [320,600,601,760,761,940,941,1060,1280,1795,390]) {
      await page.setViewportSize({width,height:width===1280 ? 720 : 844});
      await checkGuide(page,screen,{zoom:width===390});
    }
    await $("#next").click();
  }
  // The first passage now includes static marks before the settings hydrate.
  await page.waitForURL(url => url.hash === "#appearance");
  await $("#emphasis-toggle").waitFor();
  await $(".prose span").first().waitFor();
  assert.equal(await $("#customize").getAttribute("aria-expanded"),"true");
  assert.ok(await $("[name=contrast]").isVisible());
  await compareStyles(page, out, {zh:true});
  // Keep the stand-alone site useful even without persistent storage or animation support.
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {get() { throw new DOMException("Blocked", "SecurityError"); }});
    Object.defineProperty(document, "startViewTransition", {value:undefined});
  });
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"no-preference"});
  await page.goto(url + "?lang=zh");
  await checkPaper(page, "night", "system");
  await $("#customize").click();
  await $("[name=paper][value=cream]").focus();
  await page.keyboard.press("Space");
  await checkPaper(page, "cream", "light");
  await $("[data-lang=en]").click();
  await $("#guide").click();
  await checkPaper(page, "cream", "light");
  assert.equal(await $("html").getAttribute("lang"),"en");
  await $("[data-theme=dark]").click();
  await $("#compare-styles").click();
  await checkPaper(page, "night", "dark");
  assert.deepEqual(issues,[]);
  console.log("Verified", url, "3 articles, 3 modes at 3 weights, opt-in speech marks with and without emphasis, line breaks, themes, motion, recall, plain text, typography, languages, guide, comparison and ten widths.");
} finally { await browser.close(); }
