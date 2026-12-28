import { chromium } from "playwright";
import { readFile } from "node:fs/promises";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  const wordmark = await readFile("extension/icons/boldlet.svg", "utf8");
  await page.setContent("<style>body{margin:0}svg{display:block;width:100%}</style>" + wordmark);
  for (const size of [16, 32, 48, 128]) {
    await page.setViewportSize({ width: size, height: size });
    await page.screenshot({ path: "extension/icons/" + size + ".png" });
  }
} finally {
  await browser.close();
}
