import assert from "node:assert/strict";

export function inkSettled(page, selector) {
  return page.waitForFunction(selector => !document.querySelector(selector)
    .getAnimations({subtree:true}).some(a => a.id === "boldlet-ink"), selector);
}

// Pause the real browser animations. Seeking them avoids judging a 220 ms
// change by the timing of a screenshot on a possibly busy test machine.
export async function checkInkMotion(page, selector) {
  await page.emulateMedia({reducedMotion:"no-preference"});
  const root = page.locator(selector);
  await root.locator("[data-boldlet-ink]").first().waitFor();
  await root.evaluate(node => node.scrollIntoView({block:"nearest"}));
  const original = await root.textContent();
  const initial = await root.locator("[data-boldlet-ink]").allTextContents();
  for (const value of ["words","strong","light"]) {
    const frames = await page.evaluate(async ({selector,value}) => {
      const sample = document.querySelector(selector);
      const input = document.querySelector('.segment input[value="'+value+'"]');
      const group = input.closest(".segment");
      const first = group.querySelector("label");
      const x = () => new DOMMatrixReadOnly(getComputedStyle(first,"::before").transform).m41;
      const before = x();
      const height = sample.offsetHeight;
      input.click();
      const slide = group.getAnimations({subtree:true}).find(a => a.transitionProperty === "transform");
      if (!slide) throw Error("No sliding selection for " + value);
      slide.pause();
      // The reader's first batch resolves after local language detection.
      const ink = () => sample.getAnimations({subtree:true}).filter(a => a.id === "boldlet-ink");
      for (let i=0; i<12 && !ink().length; i++) await new Promise(requestAnimationFrame);
      const runs = ink();
      if (!runs.length) throw Error("No text transition for " + value);
      const runsAndFrame = [slide, ...runs];
      for (const a of runs) a.pause();
      const target = input.parentElement.getBoundingClientRect().left - first.getBoundingClientRect().left;
      const read = t => {
        for (const a of runsAndFrame) a.currentTime = a.effect.getTiming().duration * t;
        const style = getComputedStyle(runs[0].effect.target);
        return {
          x:x(), height:sample.offsetHeight, text:sample.textContent,
          stroke:parseFloat(style.webkitTextStrokeWidth), color:style.color,
        };
      };
      const samples = [read(0),read(.4),read(.99)];
      for (const a of runsAndFrame) a.finish();
      return {samples,before,target,height};
    }, {selector,value});
    const [start,mid,end] = frames.samples;
    assert.ok(Math.abs(start.x - frames.before) < .5 && Math.abs(end.x - frames.target) < .5, value);
    const between = (a,b,c) => Math.min(a,c) < b && b < Math.max(a,c);
    assert.ok(between(start.x,mid.x,end.x), "selection moves for " + value);
    assert.ok(between(start.stroke,mid.stroke,end.stroke), "ink interpolates for " + value);
    if (value === "words") {
      assert.notEqual(start.color,mid.color);
      assert.notEqual(end.color,mid.color);
    }
    for (const frame of frames.samples) {
      assert.equal(frame.text,original);
      assert.equal(frame.height,frames.height);
    }
    await inkSettled(page, selector);
  }

  // Reversing before the end must start at the stroke already on screen.
  const jump = await root.evaluate(sample => {
    const mark = sample.querySelector("[data-boldlet-ink]");
    const width = () => parseFloat(getComputedStyle(mark).webkitTextStrokeWidth);
    document.querySelector("[value=strong]").click();
    const fade = mark.getAnimations().find(a => a.id === "boldlet-ink");
    fade.pause();
    fade.currentTime = 85;
    const before = width();
    document.querySelector("[value=light]").click();
    return Math.abs(before-width());
  });
  assert.ok(jump < .001, "continuous stroke on reversal");

  // Interrupt both controls with native keyboard input and rapid reversals.
  await page.locator("[name=mode]:checked").press("ArrowRight");
  assert.equal(await page.locator("[name=mode]:checked").inputValue(), "starts");
  await page.waitForFunction(() => document.getAnimations().some(a => a.id === "boldlet-ink"));
  await page.evaluate(() => {
    for (const value of ["words","strong","starts","groups","balanced"]) {
      document.querySelector('.segment input[value="'+value+'"]').click();
    }
  });
  await inkSettled(page,selector);
  assert.equal(await root.textContent(), original);
  assert.deepEqual(await root.locator("[data-boldlet-ink]").allTextContents(), initial);
  assert.ok(await root.locator("span").evaluateAll(nodes => nodes.every(node =>
    node.hasAttribute("data-boldlet-ink") && node.style.webkitTextStrokeWidth === "0.027em")));

  await page.emulateMedia({reducedMotion:"reduce"});
  await page.locator("[name=strength]:checked").press("ArrowRight");
  await page.locator("[value=words]").click();
  await page.waitForFunction(selector =>
    document.querySelector(selector + " [data-boldlet-ink]")?.style.webkitTextStrokeWidth === "0.038em", selector);
  assert.equal(await page.evaluate(() => document.getAnimations().some(a =>
    a.id === "boldlet-ink" || a.effect.target.closest(".segment"))), false);
  await page.locator("[value=groups]").click();
  await page.locator("[value=balanced]").click();
  assert.deepEqual(await root.locator("[data-boldlet-ink]").allTextContents(), initial);
}
