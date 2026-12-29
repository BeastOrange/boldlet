// Run against an unpacked build in an isolated profile. The fixture is local and synthetic.
import { chromium } from "playwright";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const root = resolve(process.env.BOLDLET_DIR || "extension");
const output = resolve(process.env.BOLDLET_OUTPUT || "output/playwright");
const chrome = process.env.CHROMIUM_PATH || chromium.executablePath();
const mac = process.platform === "darwin";
const browser = await chromium.launchPersistentContext(resolve(output, "perf-" + Date.now()), {
  channel:"chromium", headless:true, viewport:{width:1200,height:860},
  executablePath: mac ? resolve("tests/chromium-macos.sh") : chrome,
  ignoreDefaultArgs: mac ? ["about:blank"] : [],
  env: {...process.env, BOLDLET_CHROME:chrome, BOLDLET_APPLE_LANGUAGE:"en"},
  args:["--disable-extensions-except=" + root,"--load-extension=" + root],
});
try {
  const tab = await browser.newPage();
  await tab.goto("chrome://extensions/");
  const id = await tab.locator("extensions-item").filter({hasText:/boldlet/i}).getAttribute("id");
  await tab.goto("chrome-extension://" + id + "/manifest.json");
  const contrast = await tab.evaluate(()=>chrome.runtime.getManifest().content_scripts[0].js.includes("contrast.js"));
  const set = prefs => tab.evaluate(prefs => chrome.storage.local.set(prefs), prefs);
  const page = await browser.newPage();
  const dense = process.env.BOLDLET_DENSE === "1";
  const unique = process.env.BOLDLET_UNIQUE === "1";
  const links = process.env.BOLDLET_LINKS === "1";
  const toggle = process.env.BOLDLET_TOGGLE === "1";
  const reduced = process.env.BOLDLET_REDUCE === "1";
  await page.emulateMedia({reducedMotion:reduced ? "reduce" : "no-preference"});
  // Hold both builds at the same settings. The first toggle runs directly
  // after initial emphasis so no earlier mode change warms up the dictionary.
  const initialContrast = toggle ? 80 : 50;
  await set({enabled:true, mode:"groups", strength:"balanced", linking:links, contrast:initialContrast});
  await page.route(/^https?:\/\//, route => route.fulfill({contentType:"text/html",body:
    '<!doctype html><html lang="en"><style>body{font:18px/1.55 Georgia;max-width:660px;margin:auto}</style>' +
    '<article><p id="ready">The last ferry left the busy harbour on Friday.</p><main></main></article></html>'}));
  await page.goto("https://reading.test/performance");
  await page.bringToFront();
  await page.locator("#ready [data-boldlet]").first().waitFor();
  await page.evaluate(() => {
    window.observed = [];
    new PerformanceObserver(items => observed.push(...items.getEntries().map(e=>e.duration)))
      .observe({entryTypes:["longtask"]});
    const main = document.querySelector("main");
    new PerformanceObserver(items => {
      for (const entry of items.getEntries()) if (entry.startTime >= window.began) window.shift += entry.value;
    }).observe({entryTypes:["layout-shift"]});
    main.addEventListener("transitionrun", event => {
      if (event.propertyName !== "background-position-x" || !event.target.hasAttribute("data-boldlet-sound")) return;
      if (!window.strokes++) window.firstStroke = Math.round(performance.now() - window.began);
    });
    new MutationObserver(records => {
      window.mutations += records.length;
    }).observe(main,{childList:true, subtree:true, characterData:true});
    window.start = watchInk => {
      window.mutations = 0;
      observed.length = 0;
      const probes = watchInk ? [main.firstElementChild,main.lastElementChild] : [];
      window.blankFrames = 0;
      window.strokes = window.shift = 0;
      window.firstStroke = null;
      let last = window.began = performance.now();
      window.gap = 0;
      requestAnimationFrame(function frame() {
        const now = performance.now();
        window.gap = Math.max(window.gap, now - last);
        if (probes.some(p=>!p.querySelector("[data-boldlet-ink]"))) window.blankFrames++;
        last = now;
        window.tick = requestAnimationFrame(frame);
      });
    };
  });
  const times = {};
  async function measure(name, operation, ready) {
    const ink = name === "weight" || name === "words";
    await page.evaluate(watch => window.start(watch), ink || name.startsWith("speech"));
    await operation();
    await page.waitForFunction(ready, null, {timeout:45000});
    const result = await page.evaluate(async includeMotion => {
      const elapsed = performance.now()-window.began;
      // Include the entire pen or emphasis transition in frame and task observations.
      // Keep the time to the last DOM update as a separate measurement.
      if (includeMotion) await new Promise(resolve=>setTimeout(resolve,270));
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      cancelAnimationFrame(window.tick);
      return {ms:Math.round(elapsed), maxFrameMs:Math.round(window.gap), longTasks:observed.length,
        longestMs:Math.round(Math.max(0,...observed)), mutations:window.mutations, blankFrames:window.blankFrames,
        firstStroke:window.firstStroke, strokes:window.strokes, shift:window.shift};
    }, ink || name==="speechOn");
    if (ink) assert.equal(result.blankFrames,0,name + " must keep emphasis painted");
    times[name] = result;
  }
  const count = dense ? 14 : 420;
  const populate = (repeat, count) => page.evaluate(({repeat, count, unique, dense}) => {
    const main = document.querySelector("main");
    const content = document.createDocumentFragment();
    const lines = dense && !repeat ? 30 : 1;
    for (let i=0; i<count; i++) {
      const p = document.createElement("p");
      p.textContent = Array.from({length:lines}, (_, j) => {
        const number = repeat ? 1 : i * lines + j + 1;
        return "The small village sent support to the next town on day " + number + ". " +
          (unique ? "Boat " + number : "The first boat") + " carried warm food and dry clothes for the families. " +
          "Last night the crew crossed the river to help " + (unique ? "family " + number : "out") + ".";
      }).join(" ");
      content.append(p);
    }
    main.replaceChildren(content);
    window.raw = main.textContent;
  },{repeat,count,unique,dense});
  await measure("article",()=>populate(false,count),
    () => document.querySelector("main p:last-child [data-boldlet]"));
  assert.equal(await page.locator("main p").count(),count);
  assert.equal(await page.locator("main p:has([data-boldlet])").count(),count);
  if (links) assert.ok(await page.locator("main [data-boldlet-sound]").count() >= count);
  if (toggle) {
    assert.ok(!links, "Start with speech off to time initial loading");
    const firstMark = "main p:last-child [data-boldlet-ink]";
    assert.equal(await page.locator(firstMark).first().textContent(),"small village");
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await measure("speechOn",()=>set({linking:true}), () =>
      document.querySelector("main p:last-child [data-boldlet-sound]")?.textContent === "t t");
    assert.equal(await page.locator("main p:has([data-boldlet-sound])").count(),count);
    assert.equal(await page.locator("main p:has([data-boldlet-ink])").count(),count);
    await measure("speechOff",()=>set({linking:false}), () =>
      !document.querySelector("main [data-boldlet-sound]") &&
      document.querySelector("main p:last-child [data-boldlet-ink]")?.textContent === "small village");
    assert.equal(await page.locator("main p:has([data-boldlet-ink])").count(),count);
    assert.ok(await page.evaluate(()=>document.querySelector("main").textContent === window.raw));
  }
  // Compare across releases without assuming a particular set of stroke widths.
  await page.evaluate(() => {
    window.stroke = () => parseFloat(document.querySelector("main p:last-child [data-boldlet] span")?.style.webkitTextStrokeWidth);
    window.initialStroke = window.stroke();
  });
  await measure("weight",()=>set({strength:"strong"}), () => window.stroke() > window.initialStroke);
  if (contrast) {
    await measure("contrast",()=>set({contrast:100}), () =>
      getComputedStyle(document.querySelector("main p:last-child [data-boldlet]")).color === "rgb(100, 100, 100)");
    assert.equal(times.contrast.mutations,0);
    assert.equal(await page.evaluate(()=>document.querySelector("main").textContent === window.raw),true);
    await set({contrast:50});
    await page.waitForFunction(()=>getComputedStyle(document.querySelector("main p:last-child [data-boldlet]"))
      .color==="rgb(72, 72, 72)");
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  }
  await measure("words",()=>set({mode:"words"}), () =>
    document.querySelector("main p:last-child [data-boldlet] span")?.textContent === "village");
  assert.ok(await page.evaluate(()=>document.querySelector("main").textContent === window.raw));
  await measure("replace",()=>populate(true,200),
    () => document.querySelector("main p:last-child [data-boldlet] span")?.textContent === "village");
  await measure("disable",()=>set({enabled:false}), () => !document.querySelector("main [data-boldlet]"));
  assert.ok(await page.evaluate(()=>document.querySelector("main").textContent === window.raw));
  console.log(JSON.stringify({chrome:browser.browser().version(),root,links,unique,dense,count,initialContrast,reduced,times}));
} finally { await browser.close(); }
