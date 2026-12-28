import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { routeFixture } from "./typography.mjs";

export async function checkLauncher({browser, controls, save, page, locale, output, origin}) {
  const tab = await browser.newPage();
  const zh = locale === "zh-CN";
  const language = zh ? "zh" : "en";
  const [story] = JSON.parse(await readFile("extension/passages.json","utf8"));
  const prose = story.paragraphs.slice(0,2);
  const host = tab.locator("[data-boldlet-launcher]");
  const button = host.locator(".open");
  const close = host.locator(".hide");
  const desktop = {width:760,height:450};
  tab.setDefaultTimeout(4500);
  await tab.setViewportSize(desktop);
  const settings = async trigger => {
    const launched = browser.waitForEvent("page",{timeout:5000});
    await trigger();
    const popup = await launched;
    popup.setDefaultTimeout(4500);
    await popup.locator("#enabled:enabled").waitFor();
    assert.equal(popup.url(), origin + "/popup.html");
    assert.equal(await popup.locator("#site").textContent(),"example.test");
    return popup;
  };
  try {
    await routeFixture(tab, `<!doctype html><html lang="en"><meta charset="utf-8">
      <link rel="stylesheet" href="/extension/ui.css">
      <style>
        article {padding:42px 90px 24px 44px;}
        h1 {font:500 42px/1.16 var(--book); letter-spacing:-.03em;}
        p {font:400 22px/1.55 var(--book); margin-top:24px;}
        body button, [data-boldlet-launcher] { display:none !important; }
      </style>
      <article><h1>${story.title}</h1>${prose.map(p=>"<p>"+p+"</p>").join("")}</article></html>`);
    await tab.bringToFront();
    await button.waitFor();
    assert.equal(await host.count(),1);
    const original = await button.boundingBox();
    assert.equal(original.x+original.width, desktop.width-16);
    assert.equal(await button.getAttribute("aria-label"),zh?"打开 boldlet 设置":"Open boldlet settings");
    const content = await tab.locator("article").innerHTML();
    const pages = browser.pages().length;
    await button.evaluate(el => el.click());
    await close.evaluate(el => el.click());
    assert.equal(await controls.evaluate(async()=> (await chrome.storage.local.get("showLauncher")).showLauncher),undefined);
    assert.equal(browser.pages().length,pages);
    for (const paper of ["white","cream","night"]) {
      const displayPrefs = {language,theme:paper==="night"?"dark":"light",light:paper==="cream"?"cream":"white"};
      await save({displayPrefs});
      // Only the fixture changes its own theme. The extension cannot set it.
      if (paper==="cream") assert.equal(await tab.locator("html").getAttribute("data-paper"),"white");
      await tab.evaluate(p=>document.documentElement.dataset.paper=p,paper);
      await tab.waitForFunction(()=>getComputedStyle(document.querySelector("[data-boldlet-launcher]").shadowRoot.querySelector("button"))
        .backgroundColor === getComputedStyle(document.body).backgroundColor);
      await button.hover();
      assert.equal(await close.evaluate(el=>getComputedStyle(el).opacity),"1");
      const variant = paper==="white"?"":"-"+paper;
      await tab.screenshot({path:output+"/launcher"+variant+"-"+locale+".png"});
      assert.equal(await tab.locator("article").innerHTML(),content);
    }
    await save({displayPrefs:{theme:"light",light:"white",language:zh?"en":"zh"}});
    await host.getByRole("button",{name:zh?"Open boldlet settings":"打开 boldlet 设置"}).waitFor();
    await tab.mouse.move(original.x+20,original.y+20);
    await tab.mouse.down();
    await tab.mouse.move(80,115,{steps:5});
    await tab.mouse.up();
    await tab.waitForFunction(()=>document.querySelector("[data-boldlet-launcher]").getBoundingClientRect().left === 16);
    assert.equal(browser.pages().length,pages);
    await tab.setViewportSize({width:320,height:220});
    const small = await button.boundingBox();
    assert.ok(small.y >= 11 && small.y + small.height <= 220);
    await tab.setViewportSize(desktop);

    const popup = await settings(() => button.click());
    assert.ok(await popup.locator("#floating").isChecked());
    await popup.locator("#floating").uncheck();
    await host.waitFor({state:"detached"});
    await page.locator("[data-boldlet-launcher]").waitFor({state:"detached"});
    assert.equal(await tab.locator("article").innerHTML(),content);
    await popup.locator("#floating").check();
    await button.waitFor();
    await popup.close();
    await tab.bringToFront();
    await button.hover();
    await close.click();
    await host.waitFor({state:"detached"});
    await tab.reload();
    await tab.locator("[data-boldlet-ink]").first().waitFor();
    assert.equal(await host.count(),0);
    const toolbar = await settings(()=>controls.evaluate(()=>chrome.action.openPopup()));
    assert.equal(await toolbar.locator("#floating").isChecked(),false);
    await toolbar.locator("#floating").check();
    await button.waitFor();
    await toolbar.locator("#pause").click();
    await host.waitFor({state:"detached"});
    await toolbar.locator("#pause").click();
    await button.waitFor();
    await toolbar.close();
    // Keep the same control in place across a reparse. No fresh positioning,
    // focus loss or flash when a user changes the style.
    const attached = await host.elementHandle();
    await save({mode:"starts"});
    await tab.waitForFunction(()=>document.querySelector("article [data-boldlet-ink]")?.textContent === "last");
    assert.ok(await attached.evaluate(el=>el.isConnected));
    await save({mode:"groups"});
    await tab.waitForFunction(()=>document.querySelector("article [data-boldlet-ink]")?.textContent === "last ferry");
    assert.ok(await attached.evaluate(el=>el.isConnected));
    // Older Chromium releases expose no openPopup method. Exercise that
    // branch in the same real worker, with a real settings window.
    await tab.bringToFront();
    const worker = browser.serviceWorkers()[0];
    const fallbackOpened = browser.waitForEvent("page",{timeout:5000});
    await worker.evaluate(async () => {
      const [source] = await chrome.tabs.query({active:true,lastFocusedWindow:true});
      const action = chrome.action.openPopup;
      try {
        chrome.action.openPopup = undefined;
        await openSettings(source);
      } finally {
        chrome.action.openPopup = action;
      }
    });
    const fallback = await fallbackOpened;
    fallback.setDefaultTimeout(5000);
    await fallback.locator("#enabled:enabled").waitFor();
    assert.ok(fallback.url().startsWith(origin + "/popup.html?tab="));
    assert.equal(await fallback.locator("#site").textContent(),"example.test");
    await fallback.locator("#floating").uncheck();
    await host.waitFor({state:"detached"});
    await fallback.locator("#floating").check();
    await button.waitFor();
    await fallback.close();
    await tab.locator("article").evaluate(el=>el.setAttribute("lang","fr"));
    await host.waitFor({state:"detached"});
    await tab.locator("article").evaluate(el=>el.setAttribute("lang","en"));
    await button.waitFor();
    await tab.locator("article").evaluate(el=>el.replaceChildren());
    await host.waitFor({state:"detached"});
    await tab.locator("article").evaluate((el,p)=>{
      const item=document.createElement("p");item.textContent=p;el.append(item);
    },prose[0]);
    await button.waitFor();
    await save({enabled:false});
    await host.waitFor({state:"detached"});
    assert.equal(await tab.locator("p").textContent(),prose[0]);
  } finally {
    await tab.close();
    await controls.evaluate(()=>chrome.storage.local.clear());
  }
}
