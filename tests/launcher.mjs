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
  const menu = host.getByRole("menu");
  const item = scope => menu.locator("."+scope);
  const other = page.locator("[data-boldlet-launcher]");
  const session = () => controls.evaluate(async()=>(await chrome.storage.session.get("hideLauncher")).hideLauncher);
  async function checkDocked(side) {
    await tab.waitForFunction(side => {
      const face = document.querySelector("[data-boldlet-launcher]")?.shadowRoot.querySelector(".open");
      if (!face) return false;
      const b = face.getBoundingClientRect();
      return b.x + b.width/2 === (side === "left" ? 0 : innerWidth);
    },side);
    const face = await button.boundingBox();
    const glyph = await button.locator("span").boundingBox();
    assert.ok(Math.abs(glyph.x + glyph.width/2 - face.x - face.width/2) <= .5, "letter stays centered while clipped");
    assert.equal(await button.locator("span").evaluate(el => getComputedStyle(el).transform),"none");
    assert.ok(await close.isHidden());
    assert.equal(await tab.evaluate(()=>document.documentElement.scrollWidth),tab.viewportSize().width);
  }
  const expand = async () => {
    const rect = await host.boundingBox();
    await tab.mouse.move(rect.x < 50 ? 8 : tab.viewportSize().width-8, rect.y+21);
    await close.waitFor();
    await tab.waitForFunction(()=>getComputedStyle(document.querySelector("[data-boldlet-launcher]")
      .shadowRoot.querySelector(".dock")).transform==="none");
  };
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
    await checkDocked("right");
    await tab.screenshot({path:output+"/dock-"+locale+".png"});
    assert.equal(await button.getAttribute("aria-label"),zh?"打开 boldlet 设置":"Open boldlet settings");
    await tab.locator("article [data-boldlet-ink]").first().waitFor();
    const content = await tab.locator("article").innerHTML();
    const text = await tab.locator("article").innerText();
    const first = await tab.locator("article [data-boldlet-ink]").first().elementHandle();
    const pages = browser.pages().length;
    await button.evaluate(el => el.click());
    await close.evaluate(el => el.click());
    assert.equal(await controls.evaluate(async()=> (await chrome.storage.local.get("showLauncher")).showLauncher),undefined);
    assert.equal(browser.pages().length,pages);
    await expand();
    assert.equal((await button.boundingBox()).x+42,desktop.width-14);
    await close.click();
    await menu.waitFor();
    assert.deepEqual(await menu.getByRole("menuitem").allTextContents(),zh ?
      ["当前页面关闭","仅本次关闭","所有页面关闭"] : ["Hide on this page","Hide for this session","Hide on all pages"]);
    await item("everywhere").evaluate(el=>el.click());
    assert.ok(await menu.isVisible());
    await tab.keyboard.press("ArrowUp");
    assert.ok(await item("everywhere").evaluate(el=>el.matches(":focus")));
    await tab.keyboard.press("Escape");
    assert.ok(await menu.isHidden());
    assert.ok(await close.evaluate(el=>el.matches(":focus")));
    await tab.keyboard.press("Enter");
    await menu.waitFor();
    await tab.mouse.click(150,120);
    await close.waitFor({state:"hidden"});
    assert.ok(await menu.isHidden());
    await checkDocked("right");
    for (const paper of ["white","cream","night"]) {
      const displayPrefs = {language,theme:paper==="night"?"dark":"light",light:paper==="cream"?"cream":"white"};
      await save({displayPrefs});
      // Only the fixture changes its own theme. The extension cannot set it.
      if (paper==="cream") assert.equal(await tab.locator("html").getAttribute("data-paper"),"white");
      await tab.evaluate(p=>document.documentElement.dataset.paper=p,paper);
      await tab.waitForFunction(()=>getComputedStyle(document.querySelector("[data-boldlet-launcher]").shadowRoot.querySelector("button"))
        .backgroundColor === getComputedStyle(document.body).backgroundColor);
      await tab.waitForFunction(night=>getComputedStyle(document.querySelector("article [data-boldlet]")).color ===
        (night ? "rgb(190, 190, 190)" : "rgb(89, 89, 89)"),paper==="night");
      assert.equal(await tab.locator("article [data-boldlet-ink]").first().evaluate(el=>getComputedStyle(el).color),
        paper==="night"?"rgb(255, 255, 255)":"rgb(17, 17, 17)");
      await expand();
      assert.ok(await close.isVisible());
      const variant = paper==="white"?"":"-"+paper;
      await tab.screenshot({path:output+"/launcher"+variant+"-"+locale+".png"});
      await close.click();
      await menu.waitFor();
      await tab.screenshot({path:output+"/scope"+variant+"-"+locale+".png"});
      await tab.keyboard.press("Escape");
      assert.equal(await tab.locator("article").innerText(),text);
      assert.ok(await first.evaluate(el=>el.isConnected));
    }
    await tab.evaluate(()=>document.documentElement.dataset.paper="white");
    await save({displayPrefs:{theme:"light",light:"white",language:zh?"en":"zh"}});
    await host.getByRole("button",{name:zh?"Open boldlet settings":"打开 boldlet 设置"}).waitFor();
    await expand();
    await tab.mouse.move(desktop.width-35,original.y+20);
    await tab.mouse.down();
    await tab.mouse.move(80,115,{steps:5});
    await tab.mouse.up();
    await tab.waitForFunction(()=>document.querySelector("[data-boldlet-launcher]").getBoundingClientRect().left === 14);
    await tab.mouse.move(275,130);
    await checkDocked("left");
    assert.equal(browser.pages().length,pages);
    await tab.setViewportSize({width:320,height:220});
    const small = await button.boundingBox();
    assert.ok(small.y >= 11 && small.y + small.height <= 220);
    await expand();
    await close.click();
    const fit = await menu.boundingBox();
    assert.ok(fit.x>=0 && fit.y>=0 && fit.y+fit.height<=220 && fit.x+fit.width<=320);
    await tab.keyboard.press("Escape");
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
    await expand();
    await close.click();
    await item("page").click();
    await host.waitFor({state:"detached"});
    await other.waitFor();
    assert.equal(await session(),undefined);
    assert.ok(await tab.locator("[data-boldlet-ink]").count()>0);
    await save({strength:"light"});
    await tab.waitForFunction(()=>document.querySelector("[data-boldlet-ink]")?.style.webkitTextStrokeWidth==="0.014em");
    assert.equal(await host.count(),0,"page dismissal survives preference edits");
    const restore = async () => {
      await tab.bringToFront();
      const toolbar = await settings(()=>controls.evaluate(()=>chrome.action.openPopup()));
      assert.ok(!await toolbar.locator("#floating").isChecked());
      await toolbar.locator("#floating").check();
      await button.waitFor();
      await toolbar.close();
      await tab.bringToFront();
    };
    await restore();
    await expand();
    await close.click();
    await item("page").click();
    await host.waitFor({state:"detached"});
    await tab.reload();
    await button.waitFor();
    await expand();
    await close.click();
    await tab.keyboard.press("ArrowDown");
    await tab.keyboard.press("Enter");
    await host.waitFor({state:"detached"});
    await other.waitFor({state:"detached"});
    assert.equal(await session(),true);
    const fresh = await browser.newPage();
    try {
      await routeFixture(fresh,'<!doctype html><html lang="en"><p>'+prose[0]+'</p>');
      await fresh.locator("[data-boldlet-ink]").first().waitFor({timeout:4000});
      await fresh.bringToFront();
      const check = await settings(()=>controls.evaluate(()=>chrome.action.openPopup()));
      assert.equal(await fresh.locator("[data-boldlet-launcher]").count(),0);
      assert.ok(!await check.locator("#floating").isChecked());
      await check.close();
      await restore();
      await other.waitFor();
      await fresh.locator("[data-boldlet-launcher]").waitFor({timeout:4000});
      assert.equal(await session(),undefined);
    } finally { await fresh.close(); }
    await tab.bringToFront();
    await expand();
    await close.click();
    await item("everywhere").click();
    await host.waitFor({state:"detached"});
    await other.waitFor({state:"detached"});
    assert.equal(await controls.evaluate(async()=> (await chrome.storage.local.get("showLauncher")).showLauncher),false);
    assert.equal(await session(),undefined);
    await tab.reload();
    await tab.locator("[data-boldlet-ink]").first().waitFor();
    assert.equal(await host.count(),0);
    const toolbar = await settings(()=>controls.evaluate(()=>chrome.action.openPopup()));
    assert.equal(await toolbar.locator("#floating").isChecked(),false);
    await toolbar.locator("#floating").check();
    await button.waitFor();
    await toolbar.locator("#pause").click();
    await tab.locator("article [data-boldlet]").first().waitFor({state:"detached"});
    await button.waitFor();
    await toolbar.locator("#pause").click();
    await tab.locator("article [data-boldlet]").first().waitFor();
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
    await tab.locator("article [data-boldlet]").first().waitFor({state:"detached"});
    await button.waitFor();
    await tab.locator("article").evaluate(el=>el.setAttribute("lang","en"));
    await tab.locator("article [data-boldlet]").first().waitFor();
    await tab.locator("article").evaluate(el=>el.replaceChildren());
    await button.waitFor();
    await tab.locator("article").evaluate((el,p)=>{
      const item=document.createElement("p");item.textContent=p;el.append(item);
    },prose[0]);
    await tab.locator("p [data-boldlet]").first().waitFor();
    await save({enabled:false});
    await tab.locator("p [data-boldlet]").first().waitFor({state:"detached"});
    await button.waitFor();
    assert.equal(await tab.locator("p").textContent(),prose[0]);
    await tab.reload();
    await button.waitFor();
    assert.equal(await tab.locator("article [data-boldlet]").count(),0);
    const fromPlain = await settings(()=>button.click());
    assert.equal(await fromPlain.locator("#enabled").isChecked(),false);
    await fromPlain.close();
  } finally {
    await tab.close();
    await controls.evaluate(()=>chrome.storage.session.clear());
    await controls.evaluate(()=>chrome.storage.local.clear());
  }
}
