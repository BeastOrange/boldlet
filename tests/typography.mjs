import assert from "node:assert/strict";
import { inkSettled } from "./ink-motion.mjs";

// Route the typeface and all its tokens locally. Neither fixture needs a server.
export async function routeFixture(page, html) {
  await page.route("https://example.test/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/sample") return route.fulfill({contentType:"text/html",body:html});
    if (["/extension/ui.css","/extension/vendor/colors.css","/extension/vendor/newsreader.woff2"].includes(path)) {
      return route.fulfill({path:path.slice(1)});
    }
    return route.abort();
  });
  await page.goto("https://example.test/sample");
  await page.evaluate(() => document.fonts.ready);
}

export async function proof(page, save, locale, output) {
  const zh = locale === "zh-CN";
  const text = "The last ferry slipped away from the pier.";
  const rows = [
    ["plain",zh ? "原文" : "Original",[]],
    ["groups",zh ? "词组" : "Phrases",["last ferry","slipped away"]],
    ["words",zh ? "整词" : "Words",["ferry","slipped"]],
    ["starts",zh ? "词首" : "Word starts",["last","fer","slip","away","pier"]],
  ];
  await save({enabled:false});
  await page.setViewportSize({width:760,height:560});
  await routeFixture(page, `<!doctype html><html lang=en>
    <meta charset="utf-8">
    <link rel="stylesheet" href="/extension/ui.css">
    <style>
      main { width:760px; padding:20px 36px; }
      header { padding:10px 0 26px; }
      small { font:500 16px var(--ui); color:var(--muted); }
      .brand { font-size:48px; }
      section { display:grid; grid-template-columns:142px 1fr; align-items:baseline; padding:18px 0; border-top:var(--hair); }
      p { font:400 28px/1.35 var(--book); }
      #live { width:546px; }
    </style>
    <body><main translate=no>
      <header class=between><h1 class=brand><b>bold</b>let</h1><small>${zh ? "英文阅读" : "English reading for Chrome"}</small></header>
    </main><p id=live>${text}</p></body></html>`);
  assert.equal(await page.locator("header small").innerText(),zh ? "英文阅读" : "English reading for Chrome");
  for (const [mode,label,expected] of rows) {
    if (mode !== "plain") {
      await save({enabled:true, mode, strength:"balanced"});
      await page.waitForFunction(expected => document.querySelector("#live [data-boldlet] span")?.textContent === expected,expected[0]);
      await inkSettled(page,"#live");
    }
    const spans = page.locator("#live [data-boldlet] > span");
    assert.deepEqual(await spans.allTextContents(), expected);
    await page.evaluate(label => {
      const row = document.createElement("section");
      const tag = document.createElement("small");
      tag.textContent = label;
      const clone = document.querySelector("#live").cloneNode(true);
      clone.removeAttribute("id");
      row.append(tag,clone);
      document.querySelector("main").append(row);
    },label);
  }
  assert.deepEqual(await page.locator("main p").allTextContents(), rows.map(()=>text));
  assert.ok(await page.locator("main p").evaluateAll(ps=>ps.every(p=>p.offsetHeight < 40)));
  await page.locator("main").screenshot({path:output+"/styles-"+locale+".png"});
  await save({enabled:true, mode:"groups", strength:"balanced"});
}
