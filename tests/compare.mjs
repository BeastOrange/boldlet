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
  const before = installed ? await state() : null;
  const suffix = installed ? "installed" : "site";
  await $("#compare-styles").click();
  await page.waitForURL("**/compare.html*");
  assert.equal(await $("html").getAttribute("lang"), zh ? "zh-CN" : "en");
  await $("#content button").click();
  const label = zh ? {groups:"词组", words:"整词", starts:"词首", plain:"原文"} :
    {groups:"Phrases", words:"Words", starts:"Word starts", plain:"Original"};
  for (let i = 0; i < 4; i++) {
    await $("article.prose").waitFor();
    assert.equal(await overflow(), false);
    const title = await $("h1").innerText();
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
    await $("#content > button").click();
    assert.equal(await $("article").count(), 0);
    await $("form button").click();
    assert.ok(await $("form").isVisible(), "no advance without answers");
    await $("[name=comfort]").nth(i%3).check();
    for (const [j,question] of story.questions.entries()) {
      const value = question[1 + (j===1 && i%2)];
      await page.getByRole("radio", {name:value,exact:true}).check();
    }
    if (i === 0) await page.screenshot({path:output + "/quiz-" + suffix + ".png", fullPage:true});
    assert.equal(await overflow(), false);
    await $("form button").click();
  }
  assert.equal(await overflow(), false);
  const rows = $(".results section");
  assert.equal(await rows.count(), 4);
  for (const [i,mode] of seen.entries()) {
    assert.equal(await rows.nth(i).locator("h2").textContent(), label[mode]);
    const score = await rows.nth(i).locator(".summary").textContent();
    assert.ok(score.includes(zh ? "答对 " + (2 - i%2) : (2 - i%2) + " of 2 correct"), score);
    assert.equal(await rows.nth(i).locator(".prose span").count() === 0, mode === "plain");
  }
  assert.equal(await $("details").count(), 2);
  await $("details summary").first().click();
  assert.ok(await $("details strong").first().isVisible());
  await $("details summary").first().click();
  await page.screenshot({path:output + "/result-" + suffix + ".png", fullPage:true});
  if (installed) assert.deepEqual(await state(), before, "viewing results does not save them");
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
