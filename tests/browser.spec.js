import assert from "node:assert/strict";
import { routeFixture, proof } from "./typography.mjs";
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
import { checkFontMenu, chooseFont } from "./font.mjs";
import { checkContrast, checkInk, checkPaper } from "./display.mjs";
import { checkLauncher } from "./launcher.mjs";
import { checkGuide } from "./guide.mjs";
import { watchLines, checkDirection, exerciseLines } from "./lines.mjs";
import { checkInkMotion, inkSettled } from "./ink-motion.mjs";
import { checkPageInk } from "./page-ink.mjs";
import { checkShortcut } from "./shortcut.mjs";
import { checkRecall } from "./recall.mjs";
import { compareStyles } from "./compare.mjs";
import { chromium } from "playwright";

const extension = resolve(process.env.BOLDLET_DIR || "extension");
const output = resolve(process.env.BOLDLET_OUTPUT || "output/playwright");
const locale = process.env.BOLDLET_LOCALE || "en-US";
let browser;
let controls;
let page;
let origin;
const original = "The ability to communicate complex ideas clearly and effectively is one of the most valuable skills in professional life.";
const html = `<!doctype html><html lang="en"><head><title>Fixture</title></head><body>
  <article>
    <p id="example">${original}</p>
    <p id="inline">We can <a href="#target">read</a> the <em>same book</em> every day.</p>
    <p id="mixed">你好，世界！ The sky is blue. Bonjour le monde. Hola mundo!</p>
    <p id="other" lang="de">This sentence has an explicit non-English language tag.</p>
    <p id="foreign">La lectura permite conocer otras culturas y descubrir nuevos lugares.</p>
    <div lang="zh-CN">中文。<p id="english" lang="en-US">Hello world!</p></div>
    <div id="excluded">
      <input value="This is an input"><textarea>Read the book</textarea>
      <div contenteditable="true"><p>Read the book</p></div>
      <h2>The final chapter</h2><strong>The red bus</strong><b>The blue bus</b>
      <button>Read the book</button><div role="textbox">Read the book</div>
      <pre>Read the book</pre><code>Read the book</code>
      <nav>Read the book</nav><div hidden>Read the book</div>
      <svg><text>Read the book</text></svg>
    </div>
    <p id="url">The link is https://example.org/reading and my email is hello@example.org.</p>
    <div id="dynamic"></div>
    <p data-boldlet="site">We do not own this element.</p>
  </article>
  <script>
    window.originalArticle = document.querySelector("article").innerHTML;
    window.originalText = document.querySelector("#example").firstChild;
    document.querySelector("a").addEventListener("click", e => { e.preventDefault(); window.clicked = true; });
  </script>
</body></html>`;

before(async () => {
  // Chromium exposes toolbar popups as "other" rather than ordinary tabs.
  process.env.PW_CHROMIUM_ATTACH_TO_OTHER = "1";
  await mkdir(output, { recursive: true });
  const mac = process.platform === "darwin";
  const nightInstall = Boolean(process.env.BOLDLET_DARK_INSTALL);
  const chrome = process.env.CHROMIUM_PATH || chromium.executablePath();
  const profile = process.env.BOLDLET_FRESH ? "install-" + Date.now() : "profile";
  browser = await chromium.launchPersistentContext(resolve(output, profile), {
    channel: "chromium", headless: true, viewport: null,
    executablePath: mac ? resolve("tests/chromium-macos.sh") : chrome,
    ignoreDefaultArgs: mac ? ["about:blank"] : [],
    env: { ...process.env, BOLDLET_CHROME: chrome, BOLDLET_APPLE_LANGUAGE: locale === "zh-CN" ? "zh-Hans" : "en" },
    locale, args: [...(nightInstall ? ["--force-dark-mode"] : []), "--lang=" + locale, "--disable-extensions-except=" + extension, "--load-extension=" + extension],
  });
  console.log("Testing", browser.browser()?.version(), extension);
  controls = await browser.newPage();
  controls.setDefaultTimeout(5000);
  await controls.emulateMedia({colorScheme:nightInstall ? "dark" : "light"});
  await controls.goto("chrome://extensions/");
  await controls.setViewportSize({width: 1120, height: 720});
  const dev = controls.locator("extensions-toolbar #devMode");
  if (await dev.getAttribute("aria-pressed") !== "true" &&
      !await controls.locator("extensions-toolbar #loadUnpacked").isVisible()) await dev.click();
  await controls.locator("extensions-toolbar #loadUnpacked").waitFor();
  await controls.evaluate(() => document.fonts.ready);
  const suffix = nightInstall ? "-night" : "";
  await controls.locator("extensions-toolbar").screenshot({
    path: output + "/install" + suffix + "-" + locale + ".png", animations: "disabled",
  });
  const id = await controls.locator("extensions-item").filter({ hasText: /boldlet/i }).getAttribute("id");
  origin = "chrome-extension://" + id;
  await controls.goto(origin + "/manifest.json");
  await controls.evaluate(() => chrome.storage.local.clear());
  page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.route(/^https?:\/\//, route => route.fulfill({ contentType: "text/html", body: html }));
  await page.goto("https://reading.test/story");
});

after(async () => { await browser?.close(); });
const marks = selector => page.locator(selector + " [data-boldlet='']");
const prefixes = selector => marks(selector).locator("> span").allTextContents();
const save = values => controls.evaluate(values => chrome.storage.local.set(values), values);

test("loads the unpacked extension and emphasizes intact phrases with optical weight", async () => {
  await marks("#example").waitFor();
  assert.equal(await page.locator("#example").innerText(), original);
  assert.deepEqual(await prefixes("#example"), ["complex ideas", "valuable skills", "professional life"]);
  assert.ok(await marks("#example").locator("span").first().evaluate(n => parseFloat(getComputedStyle(n).webkitTextStrokeWidth) > 0));
  assert.equal(await page.locator("#example").evaluate(p => {
    const selection = getSelection();
    selection.selectAllChildren(p);
    const copy = selection.toString();
    selection.removeAllRanges();
    return copy;
  }), original);
});

test("leaves controls, code, hidden and foreign passages alone", async () => {
  await marks("#english").waitFor();
  assert.deepEqual(await prefixes("#mixed"), ["sky"]);
  for (const selector of ["#excluded", "#other", "#foreign"]) assert.equal(await marks(selector).count(), 0);
  assert.ok(!(await prefixes("#url")).some(s => s.includes("http") || s === "exa" || s === "hel"));
  await page.locator("#inline a").click();
  assert.ok(await page.evaluate(() => window.clicked));
});

test("responds to appended content, framework edits and changing language or editability", async () => {
  const dynamic = page.locator("#dynamic");
  await dynamic.evaluate(el => { el.textContent = "The first book."; window.node = el.firstChild; });
  await marks("#dynamic").waitFor();
  await page.evaluate(() => { window.node.data = "The new text is here."; });
  await page.waitForFunction(() => document.querySelector("#dynamic [data-boldlet]") &&
    document.querySelector("#dynamic").textContent === "The new text is here.");
  assert.equal(await dynamic.innerText(), "The new text is here.");
  for (const [key, value] of [["lang", "de"], ["contenteditable", "true"], ["hidden", ""]]) {
    await dynamic.evaluate((el, [k, v]) => el.setAttribute(k, v), [key, value]);
    await marks("#dynamic").waitFor({ state: "detached" });
    assert.equal(await dynamic.textContent(), "The new text is here.");
    await dynamic.evaluate((el, k) => el.removeAttribute(k), key);
    await marks("#dynamic").waitFor();
  }
  await page.evaluate(() => window.node.remove());
  assert.equal(await dynamic.textContent(), "");
});

test("settings update the open document, and disabling restores the original nodes and markup", async () => {
  await save({ strength: "light", mode: "groups" });
  await page.waitForFunction(() => document.querySelector("#example [data-boldlet] span")?.style.webkitTextStrokeWidth === "0.014em");
  await save({ enabled: false });
  await marks("#example").waitFor({ state: "detached" });
  assert.ok(await page.evaluate(() => window.originalText === document.querySelector("#example").firstChild));
  assert.equal(await page.locator("article").innerHTML(), await page.evaluate(() => window.originalArticle));
  await save({ enabled: true, strength: "balanced", mode: "groups" });
  await marks("#example").waitFor();
});

test("a site can clear its own original text node or replace a whole paragraph", async () => {
  const dynamic = page.locator("#dynamic");
  await dynamic.evaluate(el => { el.textContent = "The book is here."; window.original = el.firstChild; });
  await marks("#dynamic").waitFor();
  await page.evaluate(() => { window.original.data = ""; });
  assert.equal(await dynamic.textContent(), "");
  await dynamic.evaluate(el => { el.textContent = "A book is here."; });
  await marks("#dynamic").waitFor();
  await dynamic.evaluate(el => { el.textContent = "The second book is here."; });
  await marks("#dynamic").waitFor();
  assert.equal(await dynamic.textContent(), "The second book is here.");
  await dynamic.evaluate(el => { el.textContent = ""; });
});

test("long articles yield between batches and stop without late writes", async () => {
  const dynamic = page.locator("#dynamic");
  const text = await dynamic.evaluate((el, paragraph) => {
    const article = document.createElement("article");
    for (let i = 0; i < 500; i++) {
      const p = document.createElement("p");
      p.textContent = paragraph;
      article.append(p);
    }
    el.replaceChildren(article);
    return article.textContent;
  }, original);
  await marks("#dynamic").nth(499).waitFor({ state: "attached" });
  assert.equal(await marks("#dynamic").count(), 500);
  assert.equal(await dynamic.textContent(), text);
  await save({ strength: "light" });
  await save({ enabled: false });
  await page.waitForFunction(() => !document.querySelector("#example [data-boldlet]"));
  assert.equal(await marks("#dynamic").count(), 0);
  assert.equal(await dynamic.textContent(), text);
  await dynamic.evaluate(el => { el.textContent = ""; });
  await save({ enabled: true, strength: "balanced" });
  await marks("#example").waitFor();
});

test("open the real popup, compare the sample, then pause and resume this host", async () => {
  const launched = browser.waitForEvent("page", { timeout: 4000 });
  await page.bringToFront();
  await controls.evaluate(() => chrome.action.openPopup());
  const popup = await launched;
  popup.setDefaultTimeout(4000);
  await popup.waitForLoadState("domcontentloaded");
  assert.equal(popup.url(), origin + "/popup.html");
  await popup.locator("#enabled:enabled").waitFor();
  await popup.waitForFunction(() => document.body.classList.contains("ready"));
  await popup.evaluate(() => document.fonts.ready);
  // Chrome resizes a toolbar popup asynchronously after localization.
  await popup.waitForFunction(() => document.querySelector("footer").getBoundingClientRect().bottom <= innerHeight);
  await popup.emulateMedia({ colorScheme: "light" });
  assert.equal(await popup.locator("#linking").isChecked(), false);
  await checkInkMotion(popup,"#example");
  await watchLines(popup,"#example");
  await popup.locator("#linking").click();
  await popup.locator("[data-boldlet-sound]").first().waitFor();
  await checkDirection(popup,0,true);
  await popup.locator("#linking").click();
  await checkDirection(popup,1,false);
  await popup.locator("[data-boldlet-sound]").first().waitFor({state:"detached"});
  await popup.locator("#linking").click();
  await checkDirection(popup,2,true);
  assert.ok((await popup.locator("[data-boldlet-sound]").allTextContents()).includes("t t"));
  await checkInk(popup, "#example");
  await checkContrast(popup, "#example");
  await popup.screenshot({ path: output + "/action-" + locale + ".png" });
  assert.equal(await popup.locator("#preview").textContent(), locale === "zh-CN" ? "阅读预览" : "Preview");
  assert.ok(await popup.evaluate(() => innerWidth === 352 &&
    document.documentElement.scrollWidth === innerWidth && document.documentElement.scrollHeight === innerHeight));
  await popup.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await checkPaper(popup, "night", "system");
  await popup.locator("[data-theme=dark]").click();
  await checkPaper(popup, "night", "dark");
  await popup.screenshot({ path: output + "/action-night-" + locale + ".png" });
  const language = locale === "zh-CN" ? "zh" : "en";
  await save({displayPrefs:{language, theme:"light", light:"cream"}});
  await checkPaper(popup, "cream", "light");
  await popup.screenshot({ path: output + "/action-cream-" + locale + ".png" });
  await save({displayPrefs:{language, theme:"system", light:"white"}});
  await checkPaper(popup, "night", "system");
  await popup.locator("[data-lang][aria-pressed=false]").click();
  assert.equal(await popup.locator("#preview").textContent(), locale === "zh-CN" ? "Preview" : "阅读预览");
  await popup.locator("[data-lang][aria-pressed=false]").click();
  await popup.locator("[data-theme=light]").click();
  await checkPaper(popup, "white", "light");
  await popup.locator("[data-theme=system]").click();
  await checkPaper(popup, "night", "system");
  assert.equal(await popup.locator("#site").textContent(), "reading.test");
  assert.ok(await popup.locator("#example span").count() >= 3);
  await popup.locator("#compare").click();
  assert.equal(await popup.locator("#example span").count(), 0);
  await popup.locator("#linking").click();
  assert.equal(await popup.locator("[data-boldlet-sound]").count(),0);
  await popup.locator("[value=strong]").click();
  await page.waitForFunction(() => document.querySelector("#example [data-boldlet] span")?.style.webkitTextStrokeWidth === "0.038em");
  // The new weight applies immediately, even while the pen is retracting.
  await page.locator("#example [data-boldlet-sound]").first().waitFor({state:"detached",timeout:1000});
  assert.deepEqual(await prefixes("#example"), ["complex ideas", "valuable skills", "professional life"]);
  for (const [mode, first] of [["words","ideas"], ["starts","abil"], ["groups","complex ideas"]]) {
    await popup.locator("[value="+mode+"]").click();
    await page.waitForFunction(expected => document.querySelector("#example [data-boldlet] span")?.textContent === expected, first);
    assert.equal(await page.locator("#example").innerText(), original);
    assert.equal(await popup.locator("[name=mode]:checked").inputValue(), mode);
  }
  await popup.locator("#enabled").click();
  await marks("#example").waitFor({ state: "detached" });
  assert.ok(await popup.locator("#pause").isDisabled());
  await popup.locator("#enabled").click();
  await marks("#example").waitFor();
  await popup.locator("#pause").click();
  await marks("#example").waitFor({ state: "detached" });
  await popup.locator("#pause").click();
  await marks("#example").waitFor();
  await popup.close();
});

test("connected speech is opt-in, handles edits and does not move text or override the master switch", async () => {
  const dynamic = page.locator("#dynamic");
  const original = "The team sent support to the next town last night. We saw a black cat and a big game.";
  await dynamic.evaluate((el,text) => {
    el.innerHTML = '<p id="speech"></p><p lang="fr">The team sent support to a town.</p><code>support to</code><p contenteditable>support to</p>';
    document.querySelector("#speech").textContent = text;
    window.speechNode = document.querySelector("#speech").firstChild;
  }, original);
  const sample = page.locator("#speech");
  const cues = dynamic.locator("[data-boldlet-sound]");
  const text = () => sample.evaluate(p => {
    const selection = getSelection();
    selection.selectAllChildren(p);
    const value = selection.toString();
    selection.removeAllRanges();
    return value;
  });
  await sample.locator("[data-boldlet]").first().waitFor();
  assert.equal(await cues.count(),0);
  const initial = await sample.boundingBox();
  try {
    await save({linking:true});
    await cues.first().waitFor();
    assert.deepEqual(await cues.allTextContents(), ["t t","t t","t n","ck c","g g"]);
    // A cloned mutable CSS declaration can expand "all" into hundreds of
    // unrelated properties when a site serializes its article.
    assert.ok(await sample.evaluate(el => Array.from(el.querySelectorAll("span"))
      .every(span => span.getAttribute("style").length < 1024)));
    assert.equal(await text(), original);
    assert.deepEqual(await sample.boundingBox(),initial);
    await sample.evaluate(el=>{ window.firstSound = el.querySelector("[data-boldlet-sound]"); });
    await save({strength:"light"});
    await page.waitForFunction(() => document.querySelector("#speech [data-boldlet-ink]")?.style.webkitTextStrokeWidth==="0.014em");
    assert.equal(await sample.evaluate(el=>el.querySelector("[data-boldlet-sound]") === window.firstSound),true);
    await save({"paused:reading.test":true});
    await cues.first().waitFor({state:"detached"});
    assert.ok(await sample.evaluate(el => el.childNodes.length === 1 && el.firstChild === window.speechNode));
    await controls.evaluate(()=>chrome.storage.local.remove("paused:reading.test"));
    await cues.first().waitFor();
    await page.evaluate(()=>{ window.speechNode.data = "They offered support to a friend."; });
    await page.waitForFunction(()=>document.querySelector("#speech [data-boldlet-sound]")?.textContent === "t t");
    assert.equal(await text(),"They offered support to a friend.");
    await sample.evaluate(el => { el.lang = "de"; });
    await cues.first().waitFor({state:"detached"});
    await sample.evaluate(el => { el.lang = "en"; });
    await cues.first().waitFor();
    await save({enabled:false});
    await cues.first().waitFor({state:"detached"});
    assert.equal(await text(),"They offered support to a friend.");
    assert.ok(await sample.evaluate(el => el.childNodes.length === 1 && el.firstChild === window.speechNode));
  } finally {
    await dynamic.evaluate(el=>el.replaceChildren());
    await save({enabled:true,linking:false,strength:"balanced"});
    await marks("#example").waitFor();
  }
});

test("keep emphasis painted while toggling speech, including a slow first dictionary load", async () => {
  const tab = await browser.newPage();
  tab.setDefaultTimeout(6000);
  const index = /^chrome-extension:.*\/vendor\/sounds\.json$/;
  const release = Promise.withResolvers();
  const cue = "The small village sent support to the next town.";
  const plain = "The small village was quiet.";
  const speech = tab.locator("#one [data-boldlet-sound]");
  try {
    await save({enabled:true,mode:"groups",linking:false});
    await tab.route(index, async route => {
      await release.promise;
      await route.continue();
    });
    await routeFixture(tab, '<!doctype html><html lang="en"><article><p id="one">'+cue+'</p>'+
      '<p id="two">'+plain+'</p><p id="edit">'+cue+'</p><p id="pair">black cat</p></article></html>');
    await tab.bringToFront();
    await tab.locator("#edit [data-boldlet-ink]").first().waitFor();
    const initial = await tab.evaluate(() => {
      const first = document.querySelector("#one");
      const second = document.querySelector("#two");
      window.wrapper = first.querySelector("[data-boldlet]");
      window.untouched = second.querySelector("[data-boldlet-ink]");
      window.gaps = 0;
      new MutationObserver(() => {
        if (!first.querySelector("[data-boldlet-ink]") || !second.querySelector("[data-boldlet-ink]")) window.gaps++;
      }).observe(document.querySelector("article"), {subtree:true,childList:true,characterData:true});
      return first.getBoundingClientRect().toJSON();
    });
    const verify = async () => {
      const status = await tab.evaluate(()=>({
        gaps:window.gaps, attached:window.wrapper.isConnected, plain:window.untouched.isConnected,
        rect:document.querySelector("#one").getBoundingClientRect().toJSON(),
      }));
      assert.deepEqual(status,{gaps:0,attached:true,plain:true,rect:initial});
      assert.deepEqual(await tab.locator("#one,#two").allTextContents(),[cue,plain]);
    };
    const popupOpened = browser.waitForEvent("page",{timeout:5000});
    await controls.evaluate(()=>chrome.action.openPopup());
    const popup = await popupOpened;
    await popup.locator("#enabled:enabled").waitFor();
    await Promise.all([tab.waitForRequest(index), popup.locator("#linking").check()]);
    await verify();
    await tab.locator("#edit").evaluate(p=>p.textContent="A new boat came in.");
    await popup.locator("#linking").uncheck();
    await popup.close();
    await save({mode:"words", strength:"light"});
    await tab.waitForFunction(()=>document.querySelector("#one [data-boldlet-ink]")?.textContent==="village");
    release.resolve();
    await tab.waitForFunction(()=>document.querySelector("#edit [data-boldlet-ink]")?.textContent==="boat");
    assert.equal(await speech.count(),0);
    assert.equal(await tab.locator("#edit").textContent(),"A new boat came in.");
    await tab.evaluate(()=>{ window.untouched = document.querySelector("#two [data-boldlet-ink]"); });
    for (const linking of [true,false,true,false]) {
      await save({linking});
      await speech.first().waitFor({state:linking?"visible":"detached"});
      await tab.locator("#pair [data-boldlet-sound]").first().waitFor({state:linking?"visible":"detached"});
      await verify();
    }
    await save({enabled:false});
    await tab.locator("article [data-boldlet]").first().waitFor({state:"detached"});
    assert.deepEqual(await tab.locator("p").allTextContents(),[cue,plain,"A new boat came in.","black cat"]);
  } finally {
    release.resolve();
    await tab.close();
    await save({enabled:true,mode:"groups",strength:"balanced",linking:false});
  }
});

test("draw and retract only visible speech marks, with mid-stroke reversal and reduced motion", async () => {
  const tab = await browser.newPage();
  tab.setDefaultTimeout(5000);
  try {
    await save({linking:false,enabled:true});
    await tab.setViewportSize({width:990,height:540});
    const story = "<p>The team sent support to a small town last night.</p>".repeat(120);
    await routeFixture(tab,'<!doctype html><html lang="en"><article>'+story+'</article></html>');
    await tab.bringToFront();
    await tab.locator("p:last-child [data-boldlet-ink]").first().waitFor();
    await exerciseLines(tab,"article",linking=>save({linking}));
    const stats = await tab.evaluate(()=>({animated,offscreen}));
    assert.ok(stats.animated > 0 && stats.animated < 5 * 120, "hidden paragraphs do not animate");
    assert.equal(stats.offscreen,0);
    assert.equal(await tab.locator("p:has([data-boldlet-ink])").count(),120);
  } finally {
    await tab.close();
    await save({linking:false});
  }
});

test("ordinary pages only animate visible ink and leave speech cues and host text intact", async () => {
  const tab = await browser.newPage();
  tab.setDefaultTimeout(4000);
  try {
    await save({enabled:true, mode:"groups", strength:"balanced", linking:true});
    await tab.setViewportSize({width:900,height:480});
    const short = "<p>The rescue team sent support to a small town last night.</p>";
    const long = '<p id="long">' + "The small village sent support to the next town last night. ".repeat(180) + '</p>';
    const story = short.repeat(60) + long + short.repeat(60);
    await routeFixture(tab,'<!doctype html><html lang="en"><style>#long{max-width:36em;font:18px/1.6 Georgia}</style><article>'+story+'</article></html>');
    await tab.bringToFront();
    await tab.locator("p:last-child [data-boldlet-sound]").first().waitFor();
    await tab.locator("p:first-child").evaluate(node => node.scrollIntoView());
    await tab.waitForFunction(() => !document.querySelector("article").getAnimations({subtree:true}).length);
    const article = tab.locator("article");
    const layout = () => article.evaluate(el => [el.innerText,el.offsetHeight,
      [...el.querySelectorAll("[data-boldlet-sound]")].map(node => node.textContent)]);
    const initial = await layout();
    for (const patch of [{mode:"words"}, {strength:"strong"}]) {
      await save(patch);
      await tab.waitForFunction(() => document.getAnimations().some(a => a.id === "boldlet-ink"));
      const runs = await article.evaluate(el => el.getAnimations({subtree:true}).map(a => {
        const box = a.effect.target.closest("p").getBoundingClientRect();
        return a.id === "boldlet-ink" && box.top < innerHeight && box.bottom > 0;
      }));
      assert.ok(runs.length > 0 && runs.length <= 96 && runs.every(Boolean));
      assert.deepEqual(await layout(),initial);
      await inkSettled(tab,"article");
      assert.deepEqual(await layout(),initial);
    }
    // This paragraph alone fills multiple screens. A budget spent at the
    // beginning of the paragraph would leave the current lines motionless.
    await tab.locator("#long").evaluate(node => node.scrollIntoView({block:"center"}));
    assert.ok((await tab.locator("#long").boundingBox()).y < -480);
    for (const patch of [{mode:"starts"}, {strength:"balanced"}]) {
      await save(patch);
      await tab.waitForFunction(() => document.getAnimations().some(a => a.id === "boldlet-ink"));
      const onscreen = await tab.locator("#long").evaluate(el => el.getAnimations({subtree:true}).map(a => {
        const box = a.effect.target.getBoundingClientRect();
        return [box.top,box.bottom];
      }));
      const offscreen = onscreen.filter(([top,bottom]) => top >= 480 || bottom <= 0);
      assert.deepEqual(offscreen,[],JSON.stringify(patch));
      assert.ok(onscreen.length > 0 && onscreen.length <= 96);
      assert.ok(onscreen.some(([top]) => top < 120) && onscreen.some(([,bottom]) => bottom > 360));
      if (patch.mode) await inkSettled(tab,"article");
    }
    await tab.emulateMedia({reducedMotion:"reduce"});
    await inkSettled(tab,"article");
    await save({mode:"groups", strength:"light"});
    await tab.waitForFunction(() => document.querySelector("p:last-child [data-boldlet-ink]")?.style.webkitTextStrokeWidth === "0.014em");
    assert.equal(await article.evaluate(el => el.getAnimations({subtree:true}).length),0);
    await save({enabled:false});
    await tab.locator("article [data-boldlet]").first().waitFor({state:"detached"});
    assert.equal(await article.innerHTML(),story);
  } finally {
    await tab.close();
    await save({enabled:true, mode:"groups", strength:"balanced", linking:false});
  }
});

test("stand-alone sound pairs work on English pages with a restrictive style policy", async () => {
  const tab = await browser.newPage();
  tab.setDefaultTimeout(4500);
  try {
    await save({linking:true});
    await tab.route(/^https?:\/\//, route => route.fulfill({
      headers:{"Content-Security-Policy":"style-src 'none'; connect-src 'none'"},
      contentType:"text/html",
      body:'<!doctype html><html lang="en"><article><p>support to</p><p>black cat</p>' +
        '<p>that thing</p><p lang="de">black cat</p><p>The small village sent support to a town.</p></article></html>',
    }));
    await tab.goto("https://policy.test/article");
    const links = tab.locator("article [data-boldlet-sound]");
    await tab.locator("p:last-child [data-boldlet-sound]").first().waitFor();
    assert.deepEqual(await links.allTextContents(), ["t t","ck c","t t"]);
    const control = tab.locator("[data-boldlet-launcher] .open");
    await control.waitFor();
    assert.equal((await control.boundingBox()).width,42);
    assert.ok(await links.evaluateAll(els => els.every(el => getComputedStyle(el).backgroundImage.includes("rgb(10, 132, 255)"))));
    const first = tab.locator("p:last-child [data-boldlet-ink]").first();
    const width = () => first.evaluate(el => parseFloat(getComputedStyle(el).webkitTextStrokeWidth));
    const balanced = await width();
    assert.ok(balanced > 0);
    await save({strength:"strong"});
    await tab.waitForFunction(previous => parseFloat(getComputedStyle(
      document.querySelector("p:last-child [data-boldlet-ink]")).webkitTextStrokeWidth) > previous, balanced);
    await save({linking:false, strength:"balanced"});
    await links.first().waitFor({state:"detached"});
    assert.equal(await tab.locator("p").first().textContent(),"support to");
  } finally {
    await tab.close();
    await save({linking:false,strength:"balanced"});
  }
});

test("tell English prose from other languages with no tag and on a mixed English page", async () => {
  await save({ strength: "balanced", mode: "groups" });
  const articles = {
    en: ["Hello world!", "A calm breeze carried leaves across the water.",
      "Difficult books reward patient readers.", "Birds flew across the sky.",
      "Reading a little each day helps us discover new ideas.",
      "Her favourite colour was blue.", "I love learning English.",
      "She opened the window and let the quiet morning in.",
      "This is the final version of the report."],
    fr: ["Bonjour le monde !", "Les enfants aiment lire des histoires avant de dormir.",
      "La lecture permet de découvrir des mondes inconnus.", "Merci beaucoup."],
    es: ["Hola mundo!", "Todos los días leo un libro antes de acostarme.", "Leer permite viajar sin salir de casa."],
    nl: ["Dit is een korte tekst in het Nederlands.", "Vandaag schijnt de zon boven de stad."],
    pt: ["Bom dia!", "A leitura abre portas para mundos desconhecidos.", "O sol nasce no horizonte."],
    it: ["Ciao a tutti!", "Leggere ogni giorno ci aiuta a imparare cose nuove."],
    de: ["Guten Morgen.", "Die Sonne scheint und die Kinder spielen im Garten."],
    zh: ["这是中文段落。", "我们使用 CPU 和 GPU 进行计算。"],
    ja: ["この本が大好きです。"], ru: ["Я читаю интересную книгу."],
  };
  const sample = await browser.newPage();
  try {
    const body = Object.entries(articles).flatMap(([lang, lines]) =>
      lines.map(text => `<p data-expected="${lang}">${text}</p>`)).join("");
    // Keep the sentinel in a later batch than the last classification.
    const end = "<div>The book is here.</div>".repeat(50) + "<div id=end>The book is here.</div>";
    await sample.route(/^https?:\/\//, route => route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html lang="${new URL(route.request().url()).searchParams.get("lang")}"><meta charset=utf-8>${body}${end}`,
    }));
    for (const hint of ["", "en"]) {
      await sample.goto("http://reading.test/article?lang=" + hint);
      await sample.locator("#end [data-boldlet]").waitFor({ timeout: 4000 });
      const errors = await sample.locator("p").evaluateAll(nodes => nodes
        .filter(p => (p.dataset.expected === "en") !== Boolean(p.querySelector("[data-boldlet]")))
        .map(p => p.textContent));
      assert.deepEqual(errors, [], "lang=" + hint + ", incorrect classifications: " + errors.join(", "));
    }
  } finally {
    await sample.close();
  }
});

test("site pauses persist on reload, stay local to the exact hostname and work across tabs", async () => {
  const other = await browser.newPage();
  try {
    await other.route(/^https?:\/\//, route => route.fulfill({ contentType: "text/html", body: html }));
    await other.goto("https://news.reading.test/story");
    const active = other.locator("#example [data-boldlet]");
    await active.waitFor({ timeout: 3500 });
    await save({ "paused:reading.test": true });
    await marks("#example").waitFor({ state: "detached" });
    assert.equal(await active.count(), 1);
    await page.reload();
    await save({ strength: "light" });
    await other.waitForFunction(() => document.querySelector("#example [data-boldlet] span")?.style.webkitTextStrokeWidth === "0.014em", null, { timeout: 3500 });
    assert.equal(await marks("#example").count(), 0);
    await save({ enabled: false });
    await active.waitFor({ state: "detached", timeout: 3500 });
    await save({ enabled: true, strength: "balanced" });
    await active.waitFor({ timeout: 3500 });
    assert.equal(await marks("#example").count(), 0);
    await controls.evaluate(() => chrome.storage.local.remove("paused:reading.test"));
    await marks("#example").waitFor();
  } finally {
    await other.close();
  }
});

test("aggressive site span styling does not override the text layout or bold weight", async () => {
  await page.addStyleTag({ content: `
    #example { line-height: 1.7; font-family: Georgia; color: rgb(13, 42, 52); }
    #example span { display: none !important; font: normal 8px monospace !important; color:red; }
  ` });
  assert.equal(await page.locator("#example").innerText(), original);
  const styles = await page.locator("#example").evaluate(p => {
    const prefix = getComputedStyle(p.querySelector("[data-boldlet] span"));
    return [prefix.fontFamily, prefix.color, prefix.lineHeight === getComputedStyle(p).lineHeight, prefix.fontWeight, prefix.webkitTextStrokeWidth];
  });
  assert.deepEqual(styles, ["Georgia", "rgb(13, 42, 52)", true, "400", "0.432px"]);
});

test("normalizing adjacent text nodes must not erase a paragraph", async () => {
  await page.locator("#example").evaluate(p => p.normalize());
  assert.equal(await page.locator("#example").textContent(), original);
  await save({ enabled: false });
  await marks("#english").waitFor({ state: "detached" });
  assert.equal(await page.locator("#example").textContent(), original);
  await save({ enabled: true });
});

test("keep the last short word and a streamed continuation intact through restoration", async () => {
  const dynamic = page.locator("#dynamic");
  const text = "The red bus";
  await dynamic.evaluate((el, text) => { el.textContent = text; window.line = el.firstChild; }, text);
  await marks("#dynamic").first().waitFor();
  await page.evaluate(() => window.line.appendData(" as we go"));
  await marks("#dynamic").first().waitFor();
  assert.equal(await dynamic.textContent(), text + " as we go");
  assert.deepEqual(await prefixes("#dynamic"), ["red bus"]);
  await page.evaluate(() => window.line.appendData(" on."));
  await marks("#dynamic").first().waitFor();
  assert.equal(await dynamic.textContent(), text + " as we go on.");
  await save({ enabled: false });
  await marks("#dynamic").first().waitFor({ state: "detached" });
  assert.equal(await dynamic.textContent(), text + " as we go on.");
  assert.ok(await dynamic.evaluate(el => el.childNodes.length === 1 && el.firstChild === window.line));
  await dynamic.evaluate(el => { el.textContent = ""; });
  await save({ enabled: true });
});

test("avoid splitting direct grid and flex children into additional layout items", async () => {
  await page.locator("#dynamic").evaluate(el => {
    el.replaceChildren();
    for (const display of ["flex", "grid", "inline-flex", "inline-grid", "block"]) {
      const p = document.createElement("p");
      p.style.display = display;
      p.textContent = "The book is here.";
      el.append(p);
    }
  });
  await page.locator("#dynamic p:last-child [data-boldlet]").waitFor();
  assert.equal(await marks("#dynamic").count(), 1);
});

test("the demo keeps both passages identical and emphasizes only the second one", async () => {
  await save({showLauncher:false});
  const demo = await browser.newPage();
  try {
    await demo.setViewportSize({ width: 740, height: 650 });
    await routeFixture(demo, await readFile("demo/index.html", "utf8"));
    await demo.locator("#reading [data-boldlet]").first().waitFor({ timeout: 4000 });
    const [a, b] = await demo.locator("p").allInnerTexts();
    assert.equal(a, b);
    assert.equal(await demo.locator("p:first-of-type span").count(), 0);
    assert.equal(await demo.locator("#reading [data-boldlet] > span").count(), 7);
    await demo.locator("main").screenshot({ path: output + "/reading.png" });
  } finally {
    await demo.close();
    await controls.evaluate(()=>chrome.storage.local.remove("showLauncher"));
  }
});

test("capture all four live page styles in one type specimen", async () => {
  await save({showLauncher:false});
  const demo = await browser.newPage();
  demo.setDefaultTimeout(4500);
  try {
    await proof(demo,save,locale,output);
  } finally {
    await demo.close();
    await controls.evaluate(()=>chrome.storage.local.remove("showLauncher"));
    await save({enabled:true, mode:"groups", strength:"balanced"});
  }
});

test("restricted tabs show only global controls, and reopened popups remember preferences", async () => {
  await save({strength:"balanced"});
  const restricted = await browser.newPage();
  try {
    await restricted.goto("chrome://extensions/");
    for (const expected of ["balanced", "light"]) {
      await restricted.bringToFront();
      const opened = browser.waitForEvent("page", { timeout: 4500 });
      await controls.evaluate(() => chrome.action.openPopup());
      const popup = await opened;
      popup.setDefaultTimeout(4500);
      await popup.locator("#enabled:enabled").waitFor();
      assert.ok(await popup.locator("#pause").isHidden());
      assert.ok((await popup.locator("#site").textContent()).length > 5);
      assert.equal(await popup.locator("[name=strength]:checked").inputValue(), String(expected));
      if (expected === "balanced") {
        await popup.locator("[value=light]").click();
        await page.waitForFunction(() => document.querySelector("#example [data-boldlet] span")?.style.webkitTextStrokeWidth === "0.014em");
      }
      await popup.close();
    }
  } finally {
    await restricted.close();
    await controls.evaluate(() => chrome.storage.local.clear());
  }
});

test("open an English article from the toolbar, customize the reader and return to the unchanged page", async () => {
  const [story] = JSON.parse(await (await import("node:fs/promises")).readFile("extension/passages.json"));
  const tab = await browser.newPage();
  const markup = `<!doctype html><html lang=en><title>${story.title}</title>
    <body><nav>Do not include this</nav><article><h1>${story.title}</h1>
    ${story.paragraphs.map(p => "<p>" + p + "</p>").join("")}
    <form><p>Private field</p></form></article></body></html>`;
  await tab.route(/^https?:\/\//, route => route.fulfill({ contentType:"text/html", body:markup }));
  await tab.goto("https://reading.test/ferry");
  await tab.locator("article [data-boldlet]").first().waitFor({ timeout:5000 });
  await tab.bringToFront();
  const opened = browser.waitForEvent("page", { timeout:5000 });
  await controls.evaluate(() => chrome.action.openPopup());
  const popup = await opened;
  const next = browser.waitForEvent("page", { timeout:5000 });
  await popup.locator("#reader:enabled").click({ timeout:5000 });
  const view = await next;
  view.setDefaultTimeout(5000);
  await view.setViewportSize({ width:1220,height:800 });
  await view.locator("article .prose span").first().waitFor();
  assert.equal(await view.locator("h1").textContent(), story.title);
  assert.deepEqual(await view.locator(".prose p").allTextContents(), story.paragraphs);
  await view.evaluate(() => document.fonts.ready);
  await checkRecall(view,output,{installed:true});
  assert.equal(await view.locator("#adjust").getAttribute("aria-expanded"),"false");
  await view.locator("#adjust").click();
  await view.evaluate(() => document.fonts.ready);
  const speech = view.locator("[name=linking]");
  assert.equal(await speech.isChecked(),false);
  await watchLines(view,".prose");
  await speech.click();
  await checkDirection(view,0,true);
  await speech.click();
  await checkDirection(view,1,false);
  await view.locator("[data-boldlet-sound]").first().waitFor({state:"detached"});
  await speech.click();
  await checkDirection(view,2,true);
  await view.locator("[data-boldlet-sound]").first().waitFor();
  await tab.locator("[data-boldlet-sound]").first().waitFor();
  await view.screenshot({path: output + "/reader-" + locale + ".png"});
  await view.emulateMedia({reducedMotion:"reduce"});
  for (const swatch of ["cream", "night"]) {
    await view.locator("[name=paper][value=" + swatch + "]").click();
    await checkPaper(view, swatch, swatch === "night" ? "dark" : "light");
    await checkInk(view, ".prose");
    await checkContrast(view, ".prose");
    await view.screenshot({path: output + "/reader-" + swatch + "-" + locale + ".png"});
  }
  await view.locator("#emphasis-toggle").click();
  await view.locator("[data-boldlet-ink]").first().waitFor({state:"detached"});
  assert.ok(await view.locator("[name=contrast]").isDisabled());
  assert.ok(await view.locator("[data-boldlet-sound]").count() > 0);
  await speech.click();
  await view.locator("[data-boldlet-sound]").first().waitFor({state:"detached"});
  await view.locator("#emphasis-toggle").click();
  await view.locator("[data-boldlet-ink]").first().waitFor();
  await view.locator("[name=paper][value=white]").click();
  await view.locator("[data-theme=system]").click();
  await checkPaper(view, "white", "system");
  await view.emulateMedia({reducedMotion:"no-preference"});
  await checkFontMenu(view, "white", "system");
  await view.keyboard.press("Escape");
  assert.ok(await view.locator("#controls").isHidden());
  await view.locator("#adjust").click();
  await chooseFont(view, "Georgia");
  for (const name of ["size","line","letters","words"]) await view.locator("[name=" + name + "]").press("ArrowRight");
  await view.locator("[value=cream]").click();
  await checkPaper(view, "cream", "light");
  const style = await view.locator(".prose").evaluate(p => {
    const css = getComputedStyle(p);
    return [css.fontFamily, css.fontSize, css.lineHeight, css.letterSpacing, css.wordSpacing, document.documentElement.dataset.paper];
  });
  assert.ok(style[0].startsWith("Georgia"));
  assert.deepEqual(style.slice(1), ["23px", "37.95px", "0.23px", "0.46px", "cream"]);
  await view.locator("#emphasis-toggle").click();
  assert.equal(await view.locator(".prose span").count(), 0);
  await view.locator("[value=night]").click();
  await view.reload();
  await view.locator("article").waitFor();
  await checkPaper(view, "night", "dark");
  assert.equal(await view.locator(".prose span").count(), 0);
  await view.locator("#adjust").click();
  await view.locator(".reset").click();
  await view.locator(".prose span").first().waitFor();
  await view.keyboard.press("Escape");
  assert.ok(await view.locator("#controls").isHidden());
  const closed = view.waitForEvent("close");
  await view.locator("#exit").click();
  await closed;
  assert.deepEqual(await tab.locator("article > p").allTextContents(), story.paragraphs);
  const data = await controls.evaluate(() => chrome.storage.local.get(null));
  assert.ok(!JSON.stringify(data).includes("Nora"));
  await tab.close();
});

test("installed guide uses actual screenshots, switches languages and opens a sample offline", async () => {
  let guide = browser.pages().find(p => p.url() === origin + "/guide.html");
  if (process.env.BOLDLET_FRESH) assert.ok(guide, "first installation opened the guide");
  if (!guide) {
    guide = await browser.newPage();
    await guide.goto(origin + "/guide.html");
  }
  guide.setDefaultTimeout(4000);
  await guide.setViewportSize({width: 1280, height: 820});
  assert.equal(await guide.locator("nav a").count(),3);
  await checkGuide(guide,"action",{zoom:true});
  assert.equal(await guide.locator(".window .capture").evaluate(img => img.naturalWidth),704);
  assert.equal(await guide.locator("#sample").getAttribute("href"),"reader.html?sample");
  await guide.screenshot({path:output+"/guide.png"});
  const first = await guide.locator("h1").textContent();
  await guide.locator("[data-lang][aria-pressed=false]").click();
  assert.notEqual(await guide.locator("h1").textContent(),first);
  await guide.locator("#next").click();
  await guide.waitForURL("**#launcher");
  await checkGuide(guide,"launcher",{zoom:true});
  assert.deepEqual(await guide.locator("kbd").allTextContents(),["Option+R","Alt+R"]);
  await guide.locator("#next").click();
  await guide.waitForURL("**#reader");
  await checkGuide(guide,"reader",{zoom:true});
  await guide.locator("#next").click();
  await guide.locator(".prose span").first().waitFor();
  assert.equal(await guide.locator("h1").textContent(),"The last ferry");
  assert.equal(await guide.locator("#adjust").getAttribute("aria-expanded"),"true");
  assert.ok(await guide.locator("#controls").isVisible());
  assert.equal(await guide.locator("[name=contrast]").inputValue(),"80");
  await guide.keyboard.press("Escape");
  assert.equal(await guide.locator("#adjust").getAttribute("aria-expanded"),"false");
  await guide.goBack();
  await guide.locator("nav [href='#action']").click();
  await guide.locator("#sample").click();
  await guide.locator("#controls").waitFor();
  assert.equal(await guide.locator("#adjust").getAttribute("aria-expanded"),"true");
  await guide.locator("[data-lang][aria-pressed=false]").click();
  await guide.close();
});

test("reader animates mode and weight changes without moving text", async () => {
  const sample = await browser.newPage();
  sample.setDefaultTimeout(4000);
  try {
    await save({linking:false,readerPrefs:{mode:"groups",strength:"balanced",emphasis:true}});
    await sample.setViewportSize({width:1140,height:830});
    await sample.goto(origin+"/reader.html?sample");
    await sample.evaluate(() => document.fonts.ready);
    await checkInkMotion(sample,".prose");
  } finally {
    await sample.close();
  }
});

test("display preferences migrate, synchronize across extension tabs and leave host pages alone", async () => {
  const first = await browser.newPage();
  const guide = await browser.newPage();
  const hostPaper = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const before = await hostPaper();
  const other = locale === "en-US" ? "zh" : "en";
  const expected = other === "zh" ? "zh-CN" : "en";
  try {
    await controls.evaluate(() => chrome.storage.local.clear());
    await save({readerPrefs: {font:"Georgia", paper:"cream", size:23}});
    for (const tab of [first, guide]) {
      tab.setDefaultTimeout(4000);
      await tab.setViewportSize({width:1140,height:830});
      await tab.emulateMedia({colorScheme:"dark", reducedMotion:"reduce"});
    }
    await first.goto(origin + "/reader.html?sample");
    await first.locator(".prose span").first().waitFor();
    assert.equal(await first.locator("#adjust").getAttribute("aria-expanded"),"true");
    await guide.goto(origin + "/guide.html#reader");
    await checkPaper(first, "cream", "light");
    await checkPaper(guide, "cream", "light");
    // Saving only typography must not discard the pre-theme reader's background.
    await first.locator("[name=line]").press("ArrowRight");
    await first.waitForFunction(async () => (await chrome.storage.local.get("readerPrefs")).readerPrefs.line === 1.65);
    await first.reload();
    await first.locator(".prose span").first().waitFor();
    assert.equal(await first.locator("html").getAttribute("data-paper"), "cream");
    assert.equal(await first.locator("#adjust").getAttribute("aria-expanded"),"true");
    const text = await first.locator(".prose").innerText();
    await guide.locator("[data-theme=dark]").click();
    await checkPaper(first, "night", "dark");
    await guide.locator("[data-lang=" + other + "]").click();
    await first.locator("html[lang=" + expected + "]").waitFor();
    assert.equal(await first.locator(".font-trigger").innerText(),"Georgia");
    assert.equal(await first.locator("[name=size]").inputValue(),"23");
    assert.equal(await first.locator(".prose").innerText(), text);
    await first.screenshot({path:output+"/reader-sync-" + expected + ".png"});
    await first.locator("[data-theme=system]").click();
    await checkPaper(guide,"night","system");
    await first.emulateMedia({colorScheme:"light"});
    await checkPaper(first,"cream","system");
    await first.locator("[name=paper][value=white]").click();
    await checkPaper(guide,"white","light");
    await guide.reload();
    await checkPaper(guide,"white","light");
    assert.equal(await guide.locator("html").getAttribute("lang"),expected);
    assert.equal(await hostPaper(),before);
    for (const width of [320,390,560,600,690,720,920,1060,1280]) {
      for (const tab of [first, guide]) {
        await tab.setViewportSize({width,height:800});
        assert.ok(await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          "display controls overflow at " + width + " on " + tab.url());
      }
    }
    await first.locator(".reset").click();
    await checkPaper(guide,"night","system");
    assert.equal(await guide.locator("html").getAttribute("lang"),expected);
  } finally {
    await first.close();
    await guide.close();
    await controls.evaluate(() => chrome.storage.local.clear());
  }
});

test("change contrast across ordinary light and dark web text without replacing nodes", async () => {
  await checkPageInk({browser,controls,save,output,origin});
});

test("show the floating button immediately on an ordinary page before any English arrives", async () => {
  const tab = await browser.newPage();
  tab.setDefaultTimeout(4000);
  try {
    await controls.evaluate(()=>chrome.storage.local.clear());
    await routeFixture(tab, '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><body><p>中文页面</p></body></html>');
    await tab.locator("[data-boldlet-launcher] .open").waitFor();
    assert.equal(await tab.locator("[data-boldlet-launcher]").count(),1);
    assert.equal(await tab.locator("[data-boldlet]").count(),0);
    assert.equal(await tab.locator("p").innerText(),"中文页面");
    await tab.locator("p").evaluate(el=>el.replaceChildren());
    await save({enabled:false});
    await tab.reload();
    await tab.locator("[data-boldlet-launcher] .open").waitFor();
  } finally {
    await tab.close();
    await controls.evaluate(()=>chrome.storage.local.clear());
  }
});

test("open settings, drag, hide or restore the half-docked floating button independently of formatting", async () => {
  await checkLauncher({ browser, controls, save, page, output, locale, origin });
});

test("apply the saved emphasis and speech cues just to the current page", async () => {
  await checkShortcut({ browser, controls, save, page, output });
});

test("compare four unseen passages without changing settings until an explicit choice", async () => {
  const tab = await browser.newPage();
  tab.setDefaultTimeout(5000);
  try {
    await save({ "paused:elsewhere.test":true, readerPrefs:{font:"Verdana",paper:"cream"} });
    await tab.setViewportSize({width:1060,height:880});
    await tab.goto(origin + "/guide.html");
    await checkPaper(tab, "cream", "light");
    await tab.locator("nav [href='#reader']").click();
    await compareStyles(tab,output,{installed:true, zh:locale === "zh-CN", apply:locale === "zh-CN" ? "plain" : "words"});
  } finally {
    await controls.evaluate(() => chrome.storage.local.clear());
    await tab.close();
  }
});

test("make a card from an ordinary web selection on request, never from a form", async () => {
  const url = "https://reading.test/excerpt";
  const tab = await browser.newPage();
  const excerpt = "The rescue team sent support to a small town last night.";
  await tab.route(url, route => route.fulfill({contentType:"text/html",
    body:'<html lang=en><article><p>' + excerpt + '</p></article><div contenteditable="true">Do not send this</div></html>'}));
  const local = () => controls.evaluate(() => chrome.storage.local.get(null));
  try {
    await save({mode:"starts",strength:"strong",linking:true,contrast:72});
    await tab.goto(url);
    await tab.locator("article [data-boldlet-sound]").first().waitFor({timeout:5000});
    const before = await local();
    await tab.bringToFront();
    await tab.locator("article p").evaluate(p => getSelection().selectAllChildren(p));
    const opened = browser.waitForEvent("page",{timeout:5000});
    await controls.evaluate(() => chrome.action.openPopup());
    const popup = await opened;
    const next = browser.waitForEvent("page",{timeout:5000});
    await popup.locator("#make-card:enabled").click({timeout:5000});
    const card = await next;
    card.setDefaultTimeout(5500);
    await card.setViewportSize({width:1200,height:800});
    await card.locator("[data-save]:enabled").waitFor();
    assert.equal(await card.locator("textarea").inputValue(),excerpt);
    assert.equal(await card.locator("[type=text]").inputValue(),"");
    assert.match(card.url(),/\/card\.html\?tab=\d+$/);
    assert.equal(await card.locator("canvas").evaluate(c => c.width),1440);
    assert.ok(await card.locator("canvas").evaluate(c => {
      const pixels = new Uint32Array(c.getContext("2d").getImageData(0,0,c.width,c.height).data.buffer);
      return pixels.some(pixel => pixel === 0xffff840a);
    }),"connected speech is blue");
    await card.screenshot({path:output + "/card-tab-" + locale + ".png"});
    const [image] = await Promise.all([card.waitForEvent("download"),card.locator("[data-save]").click()]);
    assert.equal(image.suggestedFilename(),"boldlet-3x4.png");
    const bytes = await readFile(await image.path());
    assert.equal(bytes.readUInt32BE(16),1440);
    assert.equal(bytes.readUInt32BE(20),await card.locator("canvas").evaluate(c => c.height));
    await tab.locator("[contenteditable]").evaluate(el => { el.focus(); getSelection().selectAllChildren(el); });
    await card.reload();
    await card.locator("textarea").waitFor();
    assert.equal(await card.locator("textarea").inputValue(),"");
    assert.equal(await card.isDisabled("[data-save]"),true);
    assert.deepEqual(await local(),before);
    await card.close();
  } finally {
    await tab.close();
    await controls.evaluate(() => chrome.storage.local.clear());
  }
});

test("reader cards keep the sample sidebar and article intact when dismissed", async () => {
  const view = await browser.newPage();
  view.setDefaultTimeout(5000);
  try {
    await view.goto(origin + "/reader.html?sample");
    await view.locator(".prose [data-boldlet-ink]").first().waitFor();
    const selected = await view.locator(".prose p").nth(1).evaluate(p => {
      getSelection().selectAllChildren(p);
      return p.textContent;
    });
    await view.locator("#make-card").click();
    await view.locator("[data-save]:enabled").waitFor();
    assert.equal(await view.locator("textarea").inputValue(),selected);
    assert.equal(await view.locator(".card-editor [type=text]").inputValue(),await view.locator("h1").innerText());
    await view.keyboard.press("Escape");
    await view.locator(".card-editor").waitFor({state:"detached"});
    assert.ok(await view.locator("#controls").isVisible());
    assert.equal(await view.locator(".prose p").nth(1).textContent(),selected);
    assert.ok(await view.locator("#make-card").evaluate(el => document.activeElement === el));
  } finally { await view.close(); }
});
