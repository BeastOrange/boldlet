import { chromium } from "playwright";
import { readFile } from "node:fs/promises";

const font = (await readFile("extension/vendor/newsreader.woff2")).toString("base64");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  const styles = `
    @font-face{font-family:Newsreader;font-weight:200 800;src:url(data:font/woff2;base64,${font})}
    body{margin:0;background:#fff;color:#202020;}
    div{text-align:center;font:400 72px/1 Newsreader;letter-spacing:-.045em}
    b{font-weight:700}
  `;
  await page.setContent(`<style>${styles}body{display:grid;place-items:center}div{font-size:30vw;position:relative;top:3vw;font-optical-sizing:none}</style><div><b>bold</b>let</div>`);
  await page.evaluate(() => document.fonts.ready);
  for (const size of [16,32,48,128]) {
    await page.setViewportSize({width:size,height:size});
    await page.screenshot({path:"extension/icons/"+size+".png"});
  }
  if (process.env.COMPARE) {
    const samples = ["Newsreader","Georgia","Baskerville","Snell Roundhand"];
    await page.setViewportSize({width:660,height:340});
    await page.setContent(`<style>${styles}
      body{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:170px 170px}
      section{display:grid;align-content:center;gap:12px}
      small{display:block;font:14px system-ui;text-align:center;color:#646464}
      div{font-optical-sizing:none}
    </style>${samples.map(name=>`<section><div style="font-family:'${name}';letter-spacing:${name==="Snell Roundhand"?"0":"-.045em"}"><b>bold</b>let</div><small>${name}</small></section>`).join("")}`);
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:"dist/wordmarks.png"});
  }
} finally { await browser.close(); }
