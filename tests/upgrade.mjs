// Reuse the same unpacked folder and Chrome profile across all four launches.
// A clean install alone cannot catch a stale background worker after an update.
import { chromium } from "playwright";
import { cpSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";

process.env.PW_CHROMIUM_ATTACH_TO_OTHER = "1";
assert.ok(process.env.BOLDLET_FROM, "Set BOLDLET_FROM to an extracted release from 0.3.0 through 0.8.0");
const from = resolve(process.env.BOLDLET_FROM);
const target = resolve(process.env.BOLDLET_DIR || "extension");
const manifest = path => JSON.parse(readFileSync(resolve(path,"manifest.json"),"utf8"));
const previous = manifest(from).version;
assert.ok(["0.3.0","0.4.0","0.5.0","0.6.0","0.7.0","0.8.0"].includes(previous));
const next = manifest(target);
assert.deepEqual(next.permissions,manifest(from).permissions);
const output = resolve(process.env.BOLDLET_OUTPUT || "output/playwright");
mkdirSync(output,{recursive:true});
const run = mkdtempSync(resolve(output,"upgrade-"));
const root = run + "/unpacked";
const prefs = {
  enabled:true, mode:"words", strength:"strong", "paused:paused.test":true,
  displayPrefs:{language:"zh", theme:"light", light:"cream"},
  readerPrefs:{emphasis:true,font:"Georgia",size:25,line:1.7,letters:.02,words:.06,mode:"starts",strength:"light"},
};

async function article(browser, host, reads) {
  const page = await browser.newPage();
  // Mock article traffic only. A catch-all would replace the extension's
  // own pronunciation index with the fixture HTML.
  await page.route(/^https?:\/\//,route => route.fulfill({
    contentType:"text/html",
    body:'<!doctype html><html lang="en"><p>The small village sent support to a town.</p></html>',
  }));
  await page.route(/^chrome-extension:\/\//,route => {
    const request = route.request();
    reads.push({url:new URL(request.url()),referer:request.headers().referer});
    return route.continue();
  });
  await page.goto("https://" + host + ".test/");
  return page;
}

let id, previousIndexHost;
for (const stage of ["install","upgrade","restart","persistent"]) {
  if (stage === "install" || stage === "upgrade") cpSync(stage === "install" ? from : target, root, {recursive:true});
  const browser = await chromium.launchPersistentContext(run + "/profile",{
    // Let Chrome size toolbar surfaces, as in the fresh-install suite.
    viewport:null, headless:true, channel:"chromium", executablePath:process.env.CHROMIUM_PATH,
    args:["--disable-extensions-except=" + root, "--load-extension=" + root],
  });
  browser.setDefaultTimeout(6000);
  try {
    const tab = await browser.newPage();
    await tab.goto("chrome://extensions/");
    const current = await tab.locator("extensions-item").filter({hasText:/boldlet/i}).getAttribute("id");
    id ??= current;
    assert.equal(current,id);
    const base = "chrome-extension://" + id;
    await tab.goto(base + "/manifest.json");
    const read = () => tab.evaluate(() => chrome.storage.local.get(null));
    assert.equal(await tab.evaluate(() => chrome.runtime.getManifest().version),stage === "install" ? previous : next.version);
    if (stage === "install") {
      await tab.evaluate(data => chrome.storage.local.set(data),prefs);
      assert.deepEqual(await read(),prefs);
      continue;
    }
    const again = stage !== "upgrade";
    const permanent = stage === "persistent";
    const expected = {...prefs,linking:true,contrast:74};
    const session = () => tab.evaluate(()=>chrome.storage.session.get(null));
    assert.deepEqual(await session(),{}, "a full browser restart clears only the session dismissal");
    const binding = await tab.evaluate(async ()=> (await chrome.commands.getAll()).find(c=>c.name==="apply-preferences"));
    assert.ok(binding, "updated command is registered");
    assert.deepEqual(await read(),permanent ? {...expected,showLauncher:false} : again ? expected : prefs);
    await tab.goto(base + "/reader.html?sample");
    await tab.locator(".prose [data-boldlet-ink]").first().waitFor();
    assert.equal(await tab.locator("#adjust").getAttribute("aria-expanded"),"true");
    assert.ok(await tab.locator("#controls").isVisible());
    assert.equal(await tab.locator("html").getAttribute("lang"),"zh-CN");
    assert.equal(await tab.locator("html").getAttribute("data-paper"),"cream");
    assert.equal(await tab.locator(".font-trigger").innerText(),"Georgia");
    assert.equal(await tab.locator("[name=size]").inputValue(),"25");
    assert.equal(await tab.locator("[name=contrast]").inputValue(),again?"74":"80");
    assert.equal(await tab.locator("[name=mode]:checked").inputValue(),"starts");
    const speech = tab.locator("[name=linking]");
    assert.equal(await speech.isChecked(),again);
    const reads = [], pausedReads = [];
    const paused = await article(browser,"paused",pausedReads);
    const active = await article(browser,"normal",reads);
    await active.locator("[data-boldlet-ink]").first().waitFor();
    await active.bringToFront();
    const host = active.locator("[data-boldlet-launcher]");
    if (permanent) {
      const opened = browser.waitForEvent("page");
      await tab.evaluate(()=>chrome.action.openPopup());
      const settings = await opened;
      await settings.locator("#enabled:enabled").waitFor();
      assert.equal(await host.count(),0);
      assert.ok(!await settings.locator("#floating").isChecked());
      await settings.locator("#floating").check();
      await host.waitFor();
      await settings.close();
      await active.bringToFront();
    }
    await active.locator("[data-boldlet-launcher] .open").waitFor();
    const popupOpened = browser.waitForEvent("page",{timeout:5500}).catch(()=>null);
    await active.locator("[data-boldlet-launcher] .open").click();
    const popup = await popupOpened;
    const worker = browser.serviceWorkers().find(item=>item.url() === base + "/" + next.background.service_worker);
    assert.ok(worker,"current worker is running");
    const info = await worker.evaluate(()=>({
      version: chrome.runtime.getManifest().version,
      settings: typeof openSettings, shortcut: typeof applyPreferences,
    }));
    assert.deepEqual(info,{version:next.version,settings:"function",shortcut:"function"},
      "upgrade loaded stale service-worker code: "+JSON.stringify(info));
    assert.ok(popup,"floating button opened settings after an update");
    await popup.locator("#enabled:enabled").waitFor();
    assert.equal(await popup.locator("#site").innerText(),"normal.test");
    assert.ok(await popup.locator("#floating").isChecked());
    assert.equal(await popup.locator("#shortcut").textContent(),binding.shortcut);
    if (!again) await popup.locator("[name=contrast]").fill("74");
    assert.equal(await popup.locator("[name=contrast]").inputValue(),"74");
    await tab.waitForFunction(()=>document.querySelector("[name=contrast]").value==="74");
    await popup.close();
    await paused.locator("[data-boldlet-launcher] .open").waitFor();
    if (!again) {
      assert.equal(await active.locator("[data-boldlet-sound]").count(),0);
      assert.equal(reads.length,0);
      await speech.check();
    }
    const join = active.locator("[data-boldlet-sound]").first();
    await join.waitFor();
    assert.equal(await join.textContent(),"t t");
    assert.match(await join.getAttribute("title"),/一次/);
    assert.equal(await paused.locator("[data-boldlet]").count(),0);
    assert.equal(pausedReads.length,0);
    assert.equal(reads.length,1);
    const {url, referer} = reads[0];
    assert.equal(url.pathname,"/vendor/sounds.json");
    assert.equal(url.search,"");
    assert.equal(referer,undefined);
    assert.notEqual(url.host,id);
    assert.notEqual(url.host,previousIndexHost);
    previousIndexHost = url.host;
    await tab.locator("[data-boldlet-sound]").first().waitFor();
    assert.deepEqual(await read(),permanent ? {...expected,showLauncher:true} : expected);
    if (!permanent) {
      await active.bringToFront();
      await host.locator(".open").hover();
      await host.locator(".hide").click();
      await host.locator(again ? ".everywhere" : ".session").click();
      await host.waitFor({state:"detached"});
      assert.deepEqual(await session(),again ? {} : {hideLauncher:true});
      assert.deepEqual(await read(),again ? {...expected,showLauncher:false} : expected);
      assert.ok(await active.locator("[data-boldlet-ink]").count()>0);
      await active.reload();
      await active.locator("[data-boldlet-sound]").first().waitFor();
      const opened = browser.waitForEvent("page");
      await tab.evaluate(()=>chrome.action.openPopup());
      const settings = await opened;
      await settings.locator("#enabled:enabled").waitFor();
      assert.ok(!await settings.locator("#floating").isChecked());
      assert.equal(await host.count(),0);
      await settings.close();
    }
    console.log(browser.browser().version(),stage,previous,"to",next.version,binding.shortcut,"preferences, site pauses, launcher and speech verified");
  } finally {
    await browser.close();
  }
}
