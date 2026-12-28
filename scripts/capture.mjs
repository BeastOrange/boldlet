// Render the actual unpacked extension on local content at Retina resolution.
// Profiles are isolated. No user tabs, remote articles or OS borders are captured.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { routeFixture } from "../tests/typography.mjs";

process.env.PW_CHROMIUM_ATTACH_TO_OTHER = "1";
const extension = resolve("extension");
const out = resolve("output/guide");
const scale = 2;
const mac = process.platform === "darwin";
const chrome = process.env.CHROMIUM_PATH || chromium.executablePath();
const [story] = JSON.parse(readFileSync("extension/passages.json", "utf8"));
mkdirSync(out,{recursive:true});
mkdirSync("output/playwright",{recursive:true});

async function capture(page, name, clip) {
  await page.evaluate(()=>document.fonts.ready);
  const size = await page.evaluate(()=>({width:innerWidth,height:innerHeight,scale:devicePixelRatio}));
  const box = clip || size;
  const file = await page.screenshot({path:out+"/"+name+".png",clip,fullPage:!!clip,scale:"device",animations:"disabled"});
  const width = file.readUInt32BE(16), height = file.readUInt32BE(20);
  console.log(name, width, height, "viewport", size.width, size.height, size.scale);
  assert.equal(width, box.width*scale);
  assert.equal(height, box.height*scale);
}

const sessions = new WeakMap();
async function viewport(page,width,height) {
  if (!sessions.has(page)) sessions.set(page,await page.context().newCDPSession(page));
  await sessions.get(page).send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:scale,mobile:false});
}

async function install(settings, locale, night) {
  await settings.emulateMedia({colorScheme:night ? "dark" : "light",reducedMotion:"reduce"});
  await viewport(settings,840,690);
  await settings.goto("chrome://extensions/");
  const toolbar = settings.locator("extensions-toolbar");
  if (!await toolbar.locator("#loadUnpacked").isVisible()) await toolbar.locator("#devMode").click();
  await toolbar.locator("#loadUnpacked").waitFor();
  assert.match(await toolbar.locator("#loadUnpacked").innerText(),locale==="zh-CN" ? /加载/ : /Load unpacked/i);
  const item = settings.locator("extensions-item").filter({hasText:/boldlet/i});
  await item.waitFor();
  await settings.evaluate(() => Promise.all(document.getAnimations({subtree:true}).map(a=>a.finished.catch(()=>{}))));
  for (const width of [840,520]) {
    await viewport(settings,width,690);
    await item.hover({trial:true});
    const box = await item.boundingBox();
    assert.ok(box.x > 0 && box.x + box.width < width,"Chrome extension card must fit inside the image");
    await capture(settings,"install"+(width===840?"":"-small")+(night?"-night":"")+"-"+locale,
      {x:0,y:0,width,height:Math.ceil(box.y+box.height)+30});
  }
  const id = await item.getAttribute("id");
  const origin = "chrome-extension://" + id;
  await settings.goto(origin+"/manifest.json");
  return origin;
}

async function guide(browser,settings,origin,locale,paper) {
  const language = locale.slice(0,2);
  const suffix = paper === "white" ? "" : "-" + paper;
  const displayPrefs = {language,theme:paper === "night" ? "dark" : "light",
    light:paper === "cream" ? "cream" : "white"};
  await settings.evaluate(displayPrefs=>chrome.storage.local.set({displayPrefs,linking:true}),displayPrefs);
  const article = await browser.newPage();
  // Guide stills should show the finished pen, even before the first paint.
  await article.emulateMedia({reducedMotion:"reduce"});
  await viewport(article,752,488);
  // This is a regular HTTP fixture with the real content script, not a
  // typeset imitation of its bold words or pronunciation marks.
  await routeFixture(article, '<!doctype html><html lang="en" data-paper="'+paper+'"><meta charset="utf-8">'+
    '<link rel="stylesheet" href="/extension/ui.css"><style>'+
    'body{display:grid;align-items:center;min-height:100vh}article{padding:24px 82px 24px 54px}'+
    'h1{font:520 44px/1.12 var(--book);letter-spacing:-.032em}'+
    'p{font:400 24px/1.54 var(--book);margin-top:23px;text-wrap:pretty}'+
    '@media(max-width:440px){article{padding:20px 32px} h1{font-size:36px} p{font-size:20px;margin-top:18px}}'+
    '@media(max-width:395px){article{padding-inline:22px 68px} h1{font-size:32px}p{font-size:18px}}'+
    '</style><article><h1>'+story.title+'</h1>'+story.paragraphs.slice(0,2).map(p=>'<p>'+p+'</p>').join('')+'</article></html>');
  await article.bringToFront();
  const host = article.locator("[data-boldlet-launcher]");
  await host.locator(".open").waitFor();
  await article.locator("p:last-child [data-boldlet-ink]").first().waitFor();
  await article.locator("[data-boldlet-sound]").first().waitFor();
  if (language === "en") {
    await capture(article,"docked"+suffix);
    for (const width of [752,390]) {
      await viewport(article,width,488);
      const {y} = await host.boundingBox();
      await article.mouse.move(width-4,y+21);
      await host.locator(".hide").waitFor();
      await article.waitForFunction(()=>getComputedStyle(document.querySelector("[data-boldlet-launcher]")
        .shadowRoot.querySelector(".dock")).transform==="none");
      await capture(article,"launcher"+(width===752?"":"-small")+suffix);
      await article.mouse.move(6,6);
    }
    await viewport(article,752,488);
  }
  const opened = browser.waitForEvent("page");
  await settings.evaluate(()=>chrome.action.openPopup());
  const popup = await opened;
  await popup.locator("#enabled:enabled").waitFor();
  await popup.locator("[data-boldlet-sound]").first().waitFor();
  await popup.evaluate(()=>document.fonts.ready);
  // Chrome may clamp the popup to the headless display's work area at 2x.
  // Use the actual CSS dimensions of its content for a borderless crop.
  const bounds = await popup.evaluate(()=>({
    width:document.body.offsetWidth,height:Math.ceil(document.querySelector("footer").getBoundingClientRect().bottom)
  }));
  assert.equal(await popup.locator("#range-contrast").inputValue(),"80");
  assert.equal(await popup.locator("#site").textContent(),"example.test");
  assert.equal(await popup.locator("html").getAttribute("data-paper"),paper);
  assert.equal(await popup.locator("html").getAttribute("lang"),language==="zh"?"zh-CN":"en");
  await capture(popup,"action"+suffix+"-"+locale,{x:0,y:0,...bounds});
  assert.equal(bounds.width,352);
  await popup.close();
  if (language === "en") {
    await settings.evaluate(()=>chrome.storage.local.set({showLauncher:false}));
    await host.waitFor({state:"detached"});
    await viewport(article,400,bounds.height);
    await article.bringToFront();
    assert.ok(await article.evaluate(()=>document.documentElement.scrollHeight<=innerHeight),"article would be clipped");
    await capture(article,"excerpt"+suffix);
    await settings.evaluate(()=>chrome.storage.local.remove("showLauncher"));
  }
  await article.close();
  await settings.evaluate(()=>chrome.storage.local.set({linking:false}));
  const reader = await browser.newPage();
  await viewport(reader,822,748);
  await reader.goto(origin+"/reader.html?sample");
  await reader.locator("#controls").waitFor();
  await reader.locator("p:last-child [data-boldlet-ink]").first().waitFor();
  await reader.locator(".font-trigger").waitFor();
  assert.equal(await reader.locator("#range-contrast").inputValue(),"80");
  assert.equal(await reader.locator("html").getAttribute("data-paper"),paper);
  assert.ok(await reader.locator(".reset").evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
  await capture(reader,"reader"+suffix+"-"+locale,{x:0,y:67,width:822,height:681});
  await reader.close();
}

for (const locale of ["en-US","zh-CN"]) {
  for (const night of [false,true]) {
    const profile = mkdtempSync(resolve("output/playwright/capture-"));
    const browser = await chromium.launchPersistentContext(profile, {
      channel:"chromium",headless:true,viewport:null,locale,
      executablePath:mac ? resolve("tests/chromium-macos.sh") : chrome,
      ignoreDefaultArgs:mac ? ["about:blank"] : [],
      env:{...process.env, BOLDLET_CHROME:chrome, BOLDLET_APPLE_LANGUAGE:locale==="zh-CN"?"zh-Hans":"en"},
      args:["--force-device-scale-factor="+scale,"--window-size=1550,1000","--lang="+locale,
        "--disable-extensions-except="+extension,"--load-extension="+extension,...night?["--force-dark-mode"]:[]],
    });
    browser.setDefaultTimeout(7000);
    try {
      const settings = await browser.newPage();
      const origin = await install(settings,locale,night);
      for (const paper of night ? ["night"] : ["white","cream"]) {
        await guide(browser,settings,origin,locale,paper);
      }
    } finally { await browser.close(); }
  }
}
