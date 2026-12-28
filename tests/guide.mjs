import assert from "node:assert/strict";

// Exercise the actual picture selection and CSS sizes, not only PNG headers.
export async function checkGuide(page, step, {zoom=false} = {}) {
  const frame = page.locator(".window[data-step="+step+"]");
  await frame.waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const expected = await frame.evaluate(frame => {
    const root = document.documentElement;
    const compact = innerWidth <= 600;
    const step = frame.dataset.step;
    const suffix = root.dataset.paper;
    const lang = root.lang === "zh-CN" ? "zh-CN" : "en-US";
    const variant = suffix === "white" || (step === "install" && suffix === "cream") ? "" : "-" + suffix;
    const small = compact && ["install","launcher"].includes(step) ? "-small" : "";
    return step + small + variant + (step === "launcher" ? "" : "-" + lang) + ".png";
  });
  // A resize can leave the previous picture candidate decoded until the
  // browser swaps in the new resource. Check the image actually displayed.
  await page.waitForFunction(file => {
    const image = document.querySelector(".window .capture");
    return image.complete && image.naturalWidth && image.currentSrc.endsWith("/"+file);
  }, expected);
  const info = await frame.evaluate(async frame => {
    const root = document.documentElement;
    const images = [...frame.querySelectorAll("img")].filter(i=>getComputedStyle(i).display!=="none");
    await Promise.all(images.map(i=>i.decode()));
    const controls = [...document.querySelectorAll("nav a, .actions a, .display-tools button")].filter(el=>el.offsetWidth);
    const collision = controls.some((a,i) => {
      const r = a.getBoundingClientRect();
      return controls.slice(i+1).some(b=>{
        const s = b.getBoundingClientRect();
        return r.right > s.left && s.right > r.left && r.bottom > s.top && s.bottom > r.top;
      });
    });
    return {
      overflow:root.scrollWidth>innerWidth, collision, compact:innerWidth <= 600,
      selected:document.querySelector("nav [aria-current=step]")?.hash,
      files:images.map(i=>[i.currentSrc.split("/").pop(),i.naturalWidth/i.getBoundingClientRect().width]),
      size:frame.getBoundingClientRect().width,
    };
  });
  assert.equal(info.overflow,false,step+" overflows at "+page.viewportSize().width);
  assert.equal(info.collision,false,"navigation or action overlap");
  assert.equal(info.selected,"#"+step);
  assert.equal(info.files[0][0],expected);
  assert.equal(info.files.length,step==="action" && !info.compact ? 2 : 1);
  for (const [file,density] of info.files) assert.ok(density >= 1.999, file+" has a density of "+density);
  if (!zoom) return;
  await frame.press("Enter");
  const dialog = page.locator("dialog[open]");
  await dialog.waitFor();
  await dialog.locator("img.capture").evaluate(img=>img.decode());
  assert.ok((await dialog.locator(".screen").boundingBox()).width > info.size);
  assert.ok(await dialog.locator(".close").evaluate(button=>button.matches(":focus")));
  if (info.compact && ["reader","action"].includes(step)) {
    assert.ok(await dialog.locator(".zoom").evaluate(el=>el.scrollLeft+el.clientWidth>=el.scrollWidth-1));
  }
  if (step==="reader") await dialog.locator(".close").click();
  else await page.keyboard.press("Escape");
  await dialog.waitFor({state:"hidden"});
  assert.ok(await frame.evaluate(el=>document.activeElement===el));
}
