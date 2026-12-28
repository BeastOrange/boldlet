import assert from "node:assert/strict";
import { checkPaper } from "./display.mjs";

export async function chooseFont(page, font) {
  const button = page.getByRole("combobox");
  await button.click();
  await page.getByRole("option",{name:font,exact:true}).click();
  await page.locator(".font-menu").waitFor({state:"hidden"});
  assert.equal(await button.innerText(), font);
  assert.ok(await page.locator(".prose").evaluate((node,font) =>
    getComputedStyle(node).fontFamily.startsWith(font), font));
}

export async function checkFontMenu(page, paper, theme) {
  const button = page.getByRole("combobox");
  await button.focus();
  await button.press("Enter");
  const menu = page.locator(".font-menu");
  await menu.waitFor();
  await page.getByRole("option",{selected:true}).waitFor();
  assert.equal(await page.getByRole("option").count(),5);
  await checkPaper(page,paper,theme);
  const control = await button.boundingBox();
  const chevron = await button.locator("svg").boundingBox();
  const popup = await menu.boundingBox();
  const check = await menu.locator("svg").boundingBox();
  const inset = control.x + control.width - chevron.x - chevron.width;
  assert.ok(inset >= 12 && inset <= 14, "chevron right inset " + inset);
  assert.ok(Math.abs(chevron.y + chevron.height/2 - control.y - control.height/2) < 1);
  assert.ok(Math.abs(popup.x - control.x) < 1 && Math.abs(popup.width - control.width) < 1);
  assert.ok(Math.abs(check.x - chevron.x) < 1, "selected option aligned to the arrow");
  assert.ok(popup.x >= 0 && popup.y >= 0 && popup.x + popup.width <= page.viewportSize().width &&
    popup.y + popup.height <= page.viewportSize().height, "popup must fit the screen");
  await page.keyboard.press("Escape");
  await menu.waitFor({state:"hidden"});
  assert.equal(await button.getAttribute("aria-expanded"),"false");
  assert.ok(await button.isVisible(), "closing the menu must not close the settings");
  await page.waitForFunction(()=>document.activeElement?.classList.contains("font-trigger"));
}
