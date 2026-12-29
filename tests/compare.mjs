import assert from "node:assert/strict";
import "../extension/trials.js";
import "../extension/vendor/english.js";
import "../extension/vendor/tagger.js";
import "../extension/emphasis.js";
import "../extension/core.js";

// Exercise randomized order without prescribing the implementation's order.
export async function compareStyles(page, output, { installed, zh = false, apply = "words" } = {}) {
  const $ = selector => page.locator(selector);
  const trials = new Map(BoldletTrials.map(story => [story.title,story]));
  const modes = new Set();
  const seen = [];
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  const state = () => page.evaluate(() => chrome.storage.local.get(null));
  await $("#compare-styles[href]").waitFor();
  const before = installed ? await state() : null;
  const suffix = installed ? "installed" : "site";
  await $("#compare-styles").click();
  await page.waitForURL(url => url.pathname.endsWith(zh && !installed ? "/compare-zh.html" : "/compare.html"));
  await $("article.prose").waitFor();
  assert.equal(await $("html").getAttribute("lang"), zh ? "zh-CN" : "en");
  const feelings = zh ? ["舒适", "一般", "费力"] : ["Comfortable", "Neutral", "Tiring"];
  const choices = $(".ratings button");
  const switchLanguage = () => $("[data-lang][aria-pressed=false]").click();
  assert.equal(await $("#previous").isVisible(), false);
  const label = zh ? {groups:"词组", words:"整词", starts:"词首", plain:"原文"} :
    {groups:"Phrases", words:"Words", starts:"Word starts", plain:"Original"};
  for (let i = 0; i < 4; i++) {
    await $("article.prose").waitFor();
    assert.equal(await overflow(), false);
    const title = await $("#trial-title").innerText();
    const story = trials.get(title);
    assert.ok(story, "unique trial " + title);
    trials.delete(title);
    assert.equal(story.paragraphs.join(" ").split(/\s+/).length, 94);
    assert.deepEqual(await $(".prose p").allTextContents(), story.paragraphs);
    const actual = await $(".prose span").allTextContents();
    const mode = actual.length ? Boldlet.modes.find(mode => {
      const expected = story.paragraphs.flatMap(p => BoldletEmphasis.ranges(p,{mode}).map(([a,b]) => p.slice(a,b)));
      return JSON.stringify(expected) === JSON.stringify(actual);
    }) : "plain";
    assert.ok(mode && !modes.has(mode), "each mode has one distinct passage");
    modes.add(mode);
    seen.push(mode);
    if (i === 0) await page.screenshot({path:output + "/trial-" + suffix + ".png", fullPage:true});
    assert.deepEqual(Object.keys(story).sort(), ["paragraphs","title"]);
    assert.deepEqual(await choices.allTextContents(), feelings);
    assert.equal(await $("form, input, details").count(), 0);
    if (i === 1) {
      await switchLanguage();
      assert.equal(await $("#trial-title").textContent(),title);
      assert.equal(await choices.first().textContent(),zh ? "Comfortable" : "舒适");
      assert.deepEqual(await $(".prose span").allTextContents(), actual);
      await switchLanguage();
      await $("#previous").click();
      assert.equal(await choices.first().getAttribute("aria-pressed"),"true");
      await choices.last().click();
      assert.equal(await $("#trial-title").textContent(),title);
    }
    await choices.nth(i % 3).click();
  }
  assert.equal(await overflow(), false);
  const rows = $(".results section");
  assert.equal(await rows.count(), 4);
  for (const [i,mode] of seen.entries()) {
    assert.equal(await rows.nth(i).locator("h2").textContent(), label[mode]);
    assert.equal(await rows.nth(i).locator(".summary").textContent(), feelings[i === 0 ? 2 : i % 3]);
    assert.equal(await rows.nth(i).locator(".prose span").count() === 0, mode === "plain");
  }
  assert.equal(await $("form, input, details").count(), 0);
  assert.equal(new Set(await $(".results .prose").allTextContents()).size, 1);
  assert.doesNotMatch(await $("#content").textContent(), /答对|错题|\d+\s*秒|correct|question|\d+\s*s\b/i);
  await switchLanguage();
  assert.equal(await rows.count(), 4);
  await switchLanguage();
  assert.deepEqual(await $(".results .summary").allTextContents(),[feelings[2],feelings[1],feelings[2],feelings[0]]);
  await page.screenshot({path:output + "/result-" + suffix + ".png", fullPage:true});
  if (installed) {
    const { displayPrefs: now, ...current } = await state();
    const { displayPrefs: then, ...initial } = before;
    assert.deepEqual(current, initial, "viewing results does not save them");
    if (then) assert.deepEqual(now, then, "switching back leaves the display choices unchanged");
    else assert.equal(now.language, zh ? "zh" : "en");
  }
  await rows.nth(seen.indexOf(apply)).locator("button").click();
  if (installed) {
    await $("#content a").waitFor();
    const after = await state();
    assert.equal(after.enabled, apply !== "plain");
    if (after.enabled) assert.equal(after.mode, apply);
    assert.equal(after.readerPrefs.emphasis, after.enabled);
    assert.equal(after.readerPrefs.font, before.readerPrefs.font);
    assert.equal(after["paused:elsewhere.test"], true);
    assert.ok(!JSON.stringify(after).includes("bench"));
    await $("#content a").click();
    await $("article").waitFor();
    if (after.enabled) await $(".prose span").first().waitFor();
    else assert.equal(await $(".prose span").count(), 0);
  } else {
    await $("#emphasis-toggle").waitFor();
    assert.equal(await $("#emphasis-toggle").isChecked(), apply !== "plain");
    if (apply !== "plain") assert.equal(await $("[name=mode]:checked").inputValue(), apply);
  }
}
