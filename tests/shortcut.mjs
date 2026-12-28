import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

// A Playwright page.keyboard event goes to the renderer. To exercise Chrome's
// own command dispatcher on a Mac, opt into the PID-targeted key test.
async function pressOptionR(browser, output) {
  assert.equal(process.platform, "darwin");
  const session = await browser.browser().newBrowserCDPSession();
  const {processInfo} = await session.send("SystemInfo.getProcessInfo");
  await session.detach();
  const {id} = processInfo.find(item => item.type === "browser");
  execFileSync("swift", ["-module-cache-path", resolve(output,"swift-testing"),
    resolve("tests/option-r.swift"), String(id)], {timeout:30000});
  console.log("Sent Option+R to the test browser");
}

export async function checkShortcut({browser, controls, save, page, output}) {
  const prefs = {showLauncher:false,enabled:false, mode:"starts", strength:"balanced", contrast:100, linking:true};
  const tab = await browser.newPage();
  tab.setDefaultTimeout(5000);
  const paragraph = "The rescue team sent support to a small town last night. The cook kept a spare key. She bought a red dress in town.";
  await tab.route(/^https?:\/\//, route => route.fulfill({contentType:"text/html",
    body:`<!doctype html><html lang="en"><article><p>${paragraph}</p></article></html>`}));
  const marked = tab.locator("[data-boldlet-ink]");
  const stored = () => controls.evaluate(()=>chrome.storage.local.get(null));
  const command = "apply-preferences";
  try {
    await save(prefs);
    await page.locator("#example [data-boldlet]").waitFor({state:"detached"});
    await tab.goto("https://reading.test/command");
    await tab.bringToFront();
    await tab.waitForFunction(()=>document.hasFocus());
    const binding = await controls.evaluate(async name =>
      (await chrome.commands.getAll()).find(command=>command.name === name),command);
    assert.ok(binding.description);
    assert.equal(binding.shortcut,process.platform === "darwin" ? "⌥R" : "Alt+R");
    const worker = browser.serviceWorkers()[0];
    assert.ok(await worker.evaluate(()=>chrome.commands.onCommand.hasListener(applyPreferences)));
    const invoke = () => worker.evaluate(name=>applyPreferences(name),command);
    const windows = browser.pages().length;
    if (process.env.BOLDLET_NATIVE_KEYS === "1") await pressOptionR(browser,output);
    else await invoke();
    await marked.first().waitFor();
    assert.equal(await marked.first().textContent(),"res");
    assert.equal(await marked.first().evaluate(el=>el.style.webkitTextStrokeWidth),"0.027em");
    assert.equal(await tab.locator("[data-boldlet]").first().evaluate(el=>getComputedStyle(el).color),"rgb(100, 100, 100)");
    assert.deepEqual(await tab.locator("[data-boldlet-sound]").allTextContents(),["t t","t n","k k","d d"]);
    const before = await tab.locator("article").innerHTML();
    await invoke();
    assert.equal(await tab.locator("article").innerHTML(),before,"repeated application must be idempotent");
    assert.equal(browser.pages().length,windows);
    assert.equal(await tab.locator("[data-boldlet-launcher]").count(),0);
    assert.equal(await page.locator("[data-boldlet-ink]").count(),0,"background tab changed");
    assert.deepEqual(await stored(),prefs);
    const opened = browser.waitForEvent("page",{timeout:4000});
    await controls.evaluate(()=>chrome.action.openPopup());
    const popup = await opened;
    await popup.locator("#enabled:enabled").waitFor();
    assert.equal(await popup.locator("#shortcut").innerText(),binding.shortcut);
    assert.ok(!await popup.locator("#enabled").isChecked());
    await popup.locator("#pause").click();
    await marked.first().waitFor({state:"detached"});
    assert.equal(await tab.locator("p").innerText(),paragraph);
    await popup.close();

    const pause = {"paused:reading.test":true,enabled:true};
    await save(pause);
    await tab.bringToFront();
    await invoke();
    await marked.first().waitFor();
    await save({mode:"words",linking:false});
    await tab.waitForFunction(()=>document.querySelector("[data-boldlet-ink]")?.textContent === "team");
    assert.equal(await tab.locator("[data-boldlet-sound]").count(),0);
    await tab.reload();
    assert.deepEqual(await stored(),{...prefs,...pause,mode:"words",linking:false});
    assert.equal(await marked.count(),0);
    assert.equal(await page.locator("[data-boldlet-ink]").count(),0);
  } finally {
    await tab.close();
    await controls.evaluate(()=>chrome.storage.local.clear());
  }
}
