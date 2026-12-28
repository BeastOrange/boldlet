import assert from "node:assert/strict";

export async function checkRecall(page, output, {installed = false} = {}) {
  const $ = selector => page.locator(selector);
  const original = await $(".prose").innerText();
  const size = await $(".prose").boundingBox();
  const select = (term) => $(".prose p").first().evaluate((p,term) => {
    const start = p.textContent.indexOf(term);
    if (start < 0) throw new Error(term);
    const walker = document.createTreeWalker(p,NodeFilter.SHOW_TEXT);
    let node = walker.nextNode(), offset = 0;
    const at = index => {
      while (offset + node.length < index) {
        offset += node.length;
        node = walker.nextNode();
      }
      return [node, index - offset];
    };
    getSelection().setBaseAndExtent(...at(start), ...at(start+term.length));
  },term);
  const hide = $(".recall button").first();
  await select("last ferry");
  await hide.click();
  assert.deepEqual(await page.evaluate(() => [...CSS.highlights.get("boldlet-hidden")].map(r=>r.toString())), ["last ferry"]);
  assert.equal(await $(".prose").innerText(),original);
  assert.deepEqual(await $(".prose").boundingBox(),size);
  await page.screenshot({path:output + (installed ? "/hidden-reader.png" : "/hidden-site.png")});
  const label = await hide.textContent();
  const other = $("[data-lang][aria-pressed=false]");
  await other.click();
  assert.notEqual(await hide.textContent(),label);
  assert.equal(await page.evaluate(() => CSS.highlights.get("boldlet-hidden")?.size),1);
  await other.click();
  assert.equal(await hide.textContent(),label);
  if (installed) {
    const viewport = page.viewportSize();
    for (const width of [920, 1060]) {
      await page.setViewportSize({width, height:800});
      const recall = await $(".recall").boundingBox();
      const pickers = await $(".display-tools").boundingBox();
      assert.ok(recall.x + recall.width <= pickers.x, "recall overlaps the header at " + width);
    }
    await page.setViewportSize(viewport);
  }
  await hide.click();
  assert.equal(await page.evaluate(() => CSS.highlights.get("boldlet-shown")?.size),1);
  await hide.click();
  await page.keyboard.press("Escape");
  assert.ok(await $(".recall").isHidden());
  assert.equal(await page.evaluate(() => CSS.highlights.size),0);
  await select("fer");
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.ok(await $(".recall").isHidden(), "partial words are ineligible");
  await select("ferry");
  await hide.click();
  assert.equal(await page.evaluate(()=>CSS.highlights.get("boldlet-hidden").size),installed ? 2 : 1);
  await $(".recall button").last().click();
  assert.equal(await page.evaluate(() => CSS.highlights.size),0);
  assert.equal(await $(".prose").innerText(),original);
}
