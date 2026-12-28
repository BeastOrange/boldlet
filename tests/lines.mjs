import assert from "node:assert/strict";

// Inspect actual CSS transitions. Sample only the first visible boundary so
// text measurements do not force layout for an entire article.
export async function watchLines(page, selector) {
  await page.emulateMedia({ reducedMotion:"no-preference" });
  await page.evaluate(selector => {
    const container = document.querySelector(selector);
    window.penRuns = [];
    window.animated = 0;
    window.offscreen = 0;
    const point = position => position.split(",").slice(0,2).map(n=>parseFloat(n));
    document.addEventListener("transitionrun", e => {
      const node = e.target;
      if (e.propertyName !== "background-position-x" ||
          !node.hasAttribute("data-boldlet-sound") || !container.contains(node)) return;
      animated++;
      const bounds = node.getBoundingClientRect();
      if (bounds.top > innerHeight || bounds.bottom < 0) offscreen++;
      if (node !== container.querySelector("[data-boldlet-sound]")) return;
      const animation = node.getAnimations().find(a=>a.transitionProperty === e.propertyName);
      if (!animation) return;
      const frames = animation.effect.getKeyframes().map(k=>point(k.backgroundPositionX));
      if (window.slowTip) {
        // Make the end cap settle after the shaft. Removing the underline
        // on the first completed transition cancels this one prematurely.
        animation.updatePlaybackRate(.8);
        window.slowTip = false;
      }
      const run = {frames,duration:animation.effect.getTiming().duration,positions:[],widths:[]};
      penRuns.push(run);
      function record() {
        if (!node.isConnected || animation.playState !== "running") return;
        const style = getComputedStyle(node);
        run.positions.push(point(style.backgroundPositionX));
        run.widths.push(node.getBoundingClientRect().width);
        requestAnimationFrame(record);
      }
      record();
      animation.finished.then(()=>{ run.finished = true; },()=>{ run.canceled = true; });
    },true);
  },selector);
}

export async function checkDirection(page, index, opening) {
  await page.waitForFunction(i=>window.penRuns[i]?.finished, index, {timeout:1800});
  const motion = await page.evaluate(i=>penRuns[i], index);
  assert.deepEqual(motion.frames, opening ? [[0,0],[0,100]] : [[0,100],[0,0]]);
  assert.equal(motion.duration,220);
  assert.ok(motion.positions.length > 1);
  assert.equal(new Set(motion.widths).size,1,"the pen must never scale the word");
  let last = opening ? 0 : 100;
  for (const [left,right] of motion.positions) {
    assert.equal(left,0);
    assert.ok(opening ? right >= last : right <= last);
    last = right;
  }
}

export async function exerciseLines(page, selector, set) {
  await watchLines(page,selector);
  const root = page.locator(selector);
  const text = await root.textContent();
  const first = root.locator("[data-boldlet-sound]").first();
  await set(true);
  await checkDirection(page,0,true);
  await page.evaluate(()=>{ window.slowTip = true; });
  await set(false);
  await checkDirection(page,1,false);
  await first.waitFor({state:"detached"});
  assert.equal(await root.textContent(),text);

  // Turn back just after the eraser starts. It must reverse on the same
  // element, with no late cleanup removing the newly re-enabled line.
  await set(true);
  await checkDirection(page,2,true);
  const existing = await first.elementHandle();
  await set(false);
  await page.waitForFunction(()=>penRuns[3]?.positions.some(([,right]) => right < 80));
  await set(true);
  await page.waitForFunction(()=>penRuns[4]?.finished);
  const [interrupted, resumed] = await page.evaluate(()=>penRuns.slice(3,5));
  assert.ok(interrupted.canceled);
  assert.ok(resumed.frames[0][1] > 0 && resumed.frames[0][1] < 100);
  assert.deepEqual(resumed.frames.at(-1),[0,100]);
  assert.ok(await first.evaluate((node,original)=>node === original,existing));
  assert.equal(await root.textContent(),text);
  await page.waitForFunction(el=>getComputedStyle(el).transitionDuration==="0s",existing);

  await page.emulateMedia({reducedMotion:"reduce"});
  await set(false);
  await first.waitFor({state:"detached"});
  await set(true);
  await first.waitFor();
  assert.equal(await first.evaluate(node=>getComputedStyle(node).backgroundPositionX.split(",")[1].trim()),"100%");
  await set(false);
  await first.waitFor({state:"detached"});
  assert.equal(await page.evaluate(()=>penRuns.length),5,"reduce must skip both directions");
}
