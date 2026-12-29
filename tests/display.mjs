import assert from "node:assert/strict";

const backgrounds = {
  white: "rgb(255, 255, 255)", cream: "rgb(254, 251, 233)", night: "rgb(22, 22, 29)",
};

// Follow transparent ancestors, including the chrome around the article.
export async function checkPaper(page, name, mode) {
  await page.locator(`html[data-paper=${name}] [data-theme=${mode}][aria-pressed=true]`).waitFor();
  const info = await page.evaluate(() => {
    const all = selector => [...document.querySelectorAll(selector)];
    const color = element => {
      for (let node = element; node; node = node.parentElement) {
        const css = getComputedStyle(node);
        if (css.backgroundColor !== "rgba(0, 0, 0, 0)") return css.backgroundColor;
      }
    };
    const surfaces = all("html, body, header, main, article, .page, aside, select, footer, dialog[open], " +
      ".sample, .picker, .picker button, .segment, .segment span, .font-trigger, .font-menu, .font-option");
    return {
      surfaces: surfaces.map(node => [node.className || node.tagName, color(node)]),
      scheme: getComputedStyle(document.documentElement).colorScheme,
      active: all("[data-theme][aria-pressed=true]").length,
      languages: all("[data-lang][aria-pressed=true]").length,
      papers: all("[name=paper]:checked").map(input => input.value),
      hasPaper: Boolean(document.querySelector("[name=paper]")),
      nightSwatch: all("[name=paper][value=night]").map(color),
      ink: getComputedStyle(document.body).color,
    };
  });
  for (const [surface, value] of info.surfaces) assert.equal(value, backgrounds[name], surface + " in " + name);
  assert.equal(info.scheme, name === "night" ? "dark" : "light");
  assert.equal(info.ink, name === "night" ? "rgb(238, 238, 238)" :
    name === "cream" ? "rgb(33, 32, 28)" : "rgb(32, 32, 32)");
  assert.equal(info.active, 1);
  assert.equal(info.languages, 1);
  if (info.hasPaper) assert.deepEqual(info.papers, [name]);
  if (info.hasPaper) assert.deepEqual(info.nightSwatch, [backgrounds.night]);
}

// Measure the actual rendered palette instead of relying on variable names.
export async function inkRatios(page, selector) {
  const [paper, regular, ink] = await page.locator(selector).evaluate(root => {
    // color-mix serializes as color(srgb ...). Convert through Chrome's own
    // color parser to keep the check independent of the string syntax.
    const ctx = document.createElement("canvas").getContext("2d");
    return [getComputedStyle(document.body).backgroundColor, getComputedStyle(root).color,
      getComputedStyle(root.querySelector("[data-boldlet-ink]")).color].map(color => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0,3));
    });
  });
  function luminance(color) {
    return color.map(value => value / 255).reduce((sum, value, index) =>
      sum + [.2126,.7152,.0722][index] * (value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4), 0);
  }
  const ratio = (a,b) => (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
  const [background, text, accent] = [paper, regular, ink].map(luminance);
  return {text:ratio(background,text), mark:ratio(background,accent), separation:ratio(accent,text)};
}

export async function checkInk(page, selector) {
  const {text, mark, separation} = await inkRatios(page, selector);
  const night = await page.locator("html").getAttribute("data-paper") === "night";
  assert.ok(text >= (night ? 9.5 : 6.7) && mark >= 15 && separation >= (night ? 1.8 : 2.6),
    JSON.stringify({text, mark, separation, night}));
}

export async function checkContrast(page, selector) {
  const scale = page.locator("[name=contrast]");
  const mark = await page.locator(selector + " [data-boldlet-ink]").first().elementHandle();
  const original = await mark.evaluate(el => [el.textContent, getComputedStyle(el).webkitTextStrokeWidth]);
  let previous = 0;
  assert.equal(await scale.inputValue(),"80");
  for (const [key,value] of [["Home",0],["PageUp",10],[null,50],[null,80],["End",100]]) {
    if (key) await scale.press(key);
    else await scale.fill(String(value));
    assert.equal(await scale.getAttribute("aria-valuetext"),value+"%");
    assert.equal(await page.locator(".contrast output").textContent(),value+"%");
    const {text,mark:accent,separation} = await inkRatios(page,selector);
    if (value === 0) assert.equal(separation,1);
    if (value === 50) assert.ok(text >= 8 && accent >= 15 && separation >= 1.5);
    assert.ok(text >= 5 && accent >= 14 && separation > previous,JSON.stringify({text,accent,separation,previous}));
    previous = separation;
  }
  await scale.fill("80");
  await scale.blur();
  await checkInk(page,selector);
  assert.ok(await mark.evaluate(el=>el.isConnected), "contrast must leave existing marks in place");
  assert.deepEqual(await mark.evaluate(el=>[el.textContent,getComputedStyle(el).webkitTextStrokeWidth]),original);
}

export async function checkDemoDisplay(page, output, wordLines) {
  const $ = selector => page.locator(selector);
  const theme = choice => $(`[data-theme=${choice}]`).click();
  const swatch = choice => $(`[name=paper][value=${choice}]`).click();
  const screenshot = name => page.screenshot({path:output + "/theme-" + name + ".png", fullPage:true});
  const geometry = async () => [await $("#story-title").boundingBox(), await $(".prose").boundingBox(), await wordLines()];
  await page.setViewportSize({width:893, height:937});
  await page.emulateMedia({colorScheme:"light", reducedMotion:"reduce"});
  await checkPaper(page, "white", "system");
  await $("[data-lang=zh]").click();
  assert.equal(await $("#category").textContent(), "小说");
  await checkInk(page,".prose");
  await checkContrast(page,".prose");
  const contrast = $("[name=contrast]");
  await contrast.fill("77");
  await $("[data-lang=en]").click();
  assert.equal(await contrast.inputValue(),"77");
  await $("[data-lang=zh]").click();
  await page.reload();
  await contrast.waitFor();
  assert.equal(await contrast.inputValue(),"77");
  await contrast.fill("80");
  await contrast.blur();
  await page.evaluate(()=>document.fonts.ready);
  const initial = await geometry();
  await page.emulateMedia({colorScheme:"dark"});
  await checkPaper(page, "night", "system");
  await swatch("cream");
  await checkPaper(page, "cream", "light");
  assert.deepEqual(await geometry(), initial, "ivory must preserve the text column");
  await checkInk(page,".prose");
  await screenshot("cream");
  await theme("dark");
  await page.emulateMedia({colorScheme:"light"});
  await checkPaper(page, "night", "dark");
  assert.deepEqual(await geometry(), initial, "night must preserve the text column");
  await checkInk(page,".prose");
  await screenshot("night");
  await $("[data-modal=why]").click();
  await checkPaper(page, "night", "dark");
  await page.keyboard.press("Escape");
  await theme("light");
  await checkPaper(page, "cream", "light");
  await theme("system");
  await checkPaper(page, "cream", "system");
  await page.emulateMedia({colorScheme:"dark"});
  await checkPaper(page, "night", "system");
  await page.emulateMedia({colorScheme:"light"});
  await checkPaper(page, "cream", "system");
  await swatch("cream");
  await checkPaper(page, "cream", "light");
  await swatch("white");
  await checkPaper(page, "white", "light");
  // Updating in the same task verifies that reduced motion bypasses snapshot creation.
  assert.equal(await page.evaluate(() => {
    document.querySelector("[data-theme=dark]").click();
    return document.documentElement.dataset.paper;
  }), "night");
  await theme("light");
  await page.emulateMedia({reducedMotion:"no-preference"});
  const animation = await page.evaluate(async () => {
    document.querySelector("[name=paper][value=cream]").click();
    for (let i = 0; i < 90; i++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      const animation = document.getAnimations().find(a => a.animationName === "reveal-paper");
      if (!animation) continue;
      animation.pause();
      animation.currentTime = 80;
      return { duration: animation.effect.getTiming().duration,
        frames: animation.effect.getKeyframes().map(frame => frame.clipPath) };
    }
  });
  assert.equal(animation?.duration, 250);
  assert.ok(animation.frames.every(clip => clip.endsWith("at 100% 100%)")), "reveal starts at bottom right");
  await page.screenshot({path:output + "/theme-reveal.png"});
  await page.evaluate(() => document.getAnimations().find(a => a.animationName === "reveal-paper").finish());
  await checkPaper(page, "cream", "light");
  await page.evaluate(() => {
    for (const choice of ["dark", "light"]) document.querySelector("[data-theme=" + choice + "]").click();
  });
  await page.waitForFunction(() => !document.activeViewTransition && !document.getAnimations().length);
  await checkPaper(page, "cream", "light");
  await page.emulateMedia({reducedMotion:"reduce"});
  await swatch("night");
  await checkPaper(page, "night", "dark");
  await contrast.fill("0");
  await $("#guide").click();
  await checkPaper(page, "night", "dark");
  assert.equal(await $("html").getAttribute("lang"), "zh-CN");
  const photo = async file => {
    await page.locator(`img[src="guide/${file}.png"]`).waitFor();
    await $(".window .capture").evaluate(image => image.decode());
    assert.equal(await $(".window .capture").getAttribute("src"), "guide/" + file + ".png");
  };
  await photo("action-night-zh-CN");
  await $("nav a[href='#launcher']").click();
  await photo("launcher-night");
  await $("nav a[href='#reader']").click();
  await page.waitForURL("**#reader");
  await photo("reader-night-zh-CN");
  await theme("light");
  await photo("reader-cream-zh-CN");
  await $("[data-lang=en]").click();
  await photo("reader-cream-en-US");
  await $("nav a[href='#launcher']").click();
  await photo("launcher-cream");
  await $("nav a[href='#install']").click();
  await page.waitForURL("**#install");
  await photo("install-en-US");
  await theme("dark");
  await photo("install-night-en-US");
  await $("#next").click();
  await page.waitForURL("**#action");
  await photo("action-night-en-US");
  await $("#compare-styles").click();
  await checkPaper(page, "night", "dark");
  await $(".ratings").waitFor();
  await theme("light");
  await checkPaper(page, "cream", "light");
  await $("#back").click();
  await checkPaper(page, "cream", "light");
  assert.equal(await contrast.inputValue(),"0");
  await $(".reset").click();
  assert.equal(await contrast.inputValue(),"80");
  await checkPaper(page, "white", "system");
  await page.setViewportSize({width:1440,height:960});
  await page.evaluate(() => document.fonts.ready);
}

// Compare visible letters, since collapsed spaces may belong to either line.
export function letterLines(root) {
  const walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  const tops = [];
  const range = new Range();
  while (walker.nextNode()) {
    const node = walker.currentNode;
    for (let i=0; i<node.length; i++) {
      if (!/[A-Za-z]/.test(node.data[i])) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      tops.push(Math.round(range.getBoundingClientRect().top - root.getBoundingClientRect().top));
    }
  }
  return tops;
}
