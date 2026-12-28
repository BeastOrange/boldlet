import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import "../extension/vendor/english.js";
import "../extension/emphasis.js";
import "../extension/core.js";

const root = resolve("dist/site");
const out = resolve("output/playwright");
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
  await page.screenshot({path:out+"/site-desktop.png",fullPage:true});
  const samples = JSON.parse(await readFile("extension/passages.json"));
  for (let i=0;i<samples.length;i++) {
    const story = samples[i];
    assert.equal(await $("h1").textContent(), story.title);
    for (const strength of ["balanced","light","strong"]) {
      await $("[value="+strength+"]").click();
      const expected = story.paragraphs.slice(0,3).flatMap(p=>Boldlet.prefixes(p,{strength}).map(([a,b]) => p.slice(a,b)));
      assert.deepEqual(await $(".prose b").allTextContents(), expected);
    }
    await $("#emphasis-toggle").click();
    assert.equal(await $(".prose b").count(), 0);
    assert.deepEqual(await $(".prose p").allTextContents(), story.paragraphs.slice(0,3));
    await $("#emphasis-toggle").click();
    await $("#next").click();
  }
  await $("[name=font]").selectOption("Verdana");
  for(const name of ["size","line","letters","words"]) await $("[name="+name+"]").press("End");
  await $("[value=night]").click();
  await $("#lang").click();
  assert.equal(await $("html").getAttribute("lang"),"zh-CN");
  assert.equal(await $(".page").getAttribute("data-paper"),"night");
  assert.equal(await $(".prose").evaluate(n=>getComputedStyle(n).fontSize),"32px");
  for(const width of [1440,1024,820,768,390,320]) {
    await page.setViewportSize({width,height:900});
    assert.ok(await page.evaluate(()=>document.body.scrollWidth <= innerWidth),"overflow at "+width);
  }
  await page.setViewportSize({width:390,height:844});
  await $("#customize").click();
  await $(".reset").click();
  await $("#customize").click();
  await page.screenshot({path:out+"/site-mobile.png"});
  await $("[data-modal=why]").click();
  await $("dialog[open]").waitFor();
  await page.keyboard.press("Escape");
  await $("#get").click();
  await $("#download").waitFor();
  assert.ok((await $("#download").getAttribute("href")).includes("/boldlet/releases"));
  for (const screen of ["install","action","reader"]) {
    await page.waitForFunction(id=>document.querySelector("img")?.src.includes(id+"-zh-CN"),screen);
    await $("img").evaluate(img=>img.decode());
    assert.ok(await page.evaluate(()=>document.body.scrollWidth <= innerWidth));
    await $("#next").click();
  }
  await $(".prose b").first().waitFor();
  assert.deepEqual(issues,[]);
  console.log("Verified", url, "3 articles, 3 cue densities, plain text, typography, languages, guide and six widths.");
} finally { await browser.close(); }
