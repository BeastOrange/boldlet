import assert from "node:assert/strict";
import {routeFixture} from "./typography.mjs";

// Exercise the actual toolbar and reader against the same live page. The site
// has black-on-white and white-on-dark text at the same time.
export async function checkPageInk({browser, controls, save, output, origin}) {
  const tab = await browser.newPage();
  const text = "The last ferry of the evening slipped away from the pier with a bicycle, two passengers and a crate of oranges.";
  const colors = id => tab.locator("#"+id).evaluate(el => [el.querySelector("[data-boldlet]"),
    el.querySelector("[data-boldlet-ink]")].map(node=>getComputedStyle(node).color));
  const wait = (id,tone) => tab.waitForFunction(([id,color]) => {
    const node = document.querySelector("#"+id+" [data-boldlet]");
    return node && getComputedStyle(node).color === color;
  }, [id,tone]);
  const original = ["rgb(0, 0, 0)","rgb(0, 0, 0)"];
  const dark = ["rgb(180, 180, 180)","rgb(255, 255, 255)"];
  const light = ["rgb(100, 100, 100)","rgb(0, 0, 0)"];
  const prefs = await controls.evaluate(()=>chrome.storage.local.get(null));
  let view;
  try {
    await save({enabled:true, mode:"groups", strength:"balanced",contrast:50, linking:false});
    tab.setDefaultTimeout(5000);
    await tab.setViewportSize({width:900,height:700});
    await routeFixture(tab,`<!doctype html><html lang="en"><meta charset="utf-8">
      <style>
        body {margin:0;background:white;color:black;font:23px/1.6 Georgia,serif}
        p {margin:0;padding:20px 54px}
        .night {background:#16161d;color:white}
        a {color:rgb(15,70,140)}
        #colored {color:rgb(14,100,172)}
        #photo {background:linear-gradient(white,#eee)}
        #modern {color:oklch(98% 0.002 240);background:color(srgb .086 .086 .114)}
      </style>
      <article>
        <section><p id="day">${text}</p><div class="night"><p id="night">${text}</p></div></section>
        <p id="link"><a href="#target">${text}</a></p>
        <p id="colored">${text}</p><p id="photo">${text}</p>
        <p id="modern">${text}</p>
        <p id="mixed">中文内容。${text} Bonjour le monde.</p>
        <p id="foreign" lang="fr">Bonjour le monde.</p><code>${text}</code>
      </article>`);
    await wait("day","rgb(72, 72, 72)");
    await tab.locator("#mixed [data-boldlet-ink]").first().waitFor();
    await tab.evaluate(() => {
      window.mark = document.querySelector("#day [data-boldlet-ink]");
      window.writes = 0;
      new MutationObserver(r=>writes+=r.length).observe(document.querySelector("article"),
        {characterData:true,childList:true,subtree:true});
    });
    const geometry = () => tab.locator("section").evaluate(el=>[el.innerText,el.offsetHeight,
      getComputedStyle(mark).webkitTextStrokeWidth,mark.getBoundingClientRect().x,mark.getBoundingClientRect().y]);
    const start = await geometry();
    await tab.bringToFront();
    const opened = browser.waitForEvent("page",{timeout:5000});
    await controls.evaluate(()=>chrome.action.openPopup());
    const popup = await opened;
    popup.setDefaultTimeout(4500);
    await popup.locator("#enabled:enabled").waitFor();
    const slider = popup.locator("[name=contrast]");
    await slider.press("Home");
    await wait("day",original[0]);
    assert.deepEqual(await colors("day"),original);
    await tab.locator("section").screenshot({path:output+"/page-low.png"});
    await slider.press("End");
    await wait("day",light[0]);
    assert.deepEqual(await colors("day"),light);
    assert.deepEqual(await colors("night"),dark);
    assert.deepEqual(await colors("modern"),dark);
    assert.deepEqual(await colors("link"),Array(2).fill("rgb(15, 70, 140)"));
    assert.deepEqual(await colors("colored"),Array(2).fill("rgb(14, 100, 172)"));
    for (const id of ["mixed","photo"]) assert.deepEqual(await colors(id),original);
    assert.equal(await tab.locator("#foreign [data-boldlet], code [data-boldlet]").count(),0);
    assert.deepEqual(await geometry(),start);
    assert.deepEqual(await tab.evaluate(()=>[mark.isConnected,writes]),[true,0]);
    await tab.locator("section").screenshot({path:output+"/page-high.png"});
    const thumb = await slider.boundingBox();
    const y = thumb.y + thumb.height/2;
    await popup.mouse.move(thumb.x+thumb.width-7,y);
    await popup.mouse.down();
    await popup.mouse.move(thumb.x+7,y,{steps:14});
    await popup.mouse.move(thumb.x+thumb.width-7,y,{steps:18});
    await popup.mouse.up();
    await wait("day",light[0]);
    assert.equal(await slider.inputValue(),"100");
    assert.equal(await controls.evaluate(async()=>(await chrome.storage.local.get("contrast")).contrast),100);
    assert.deepEqual(await tab.evaluate(()=>[mark.isConnected,writes]),[true,0]);
    await popup.close();
    await tab.locator("#day").evaluate(p=>p.classList.add("night"));
    await wait("day",dark[0]);
    assert.deepEqual(await colors("day"),dark);
    await tab.locator("#day").evaluate(p=>p.classList.remove("night"));
    await wait("day",light[0]);
    await tab.emulateMedia({forcedColors:"active"});
    await tab.waitForFunction(()=> {
      const wrapper = document.querySelector("#day [data-boldlet]");
      return wrapper.style.getPropertyValue("--boldlet-mark") === "initial" &&
        getComputedStyle(wrapper).color === getComputedStyle(wrapper.parentNode).color;
    });
    await tab.emulateMedia({forcedColors:"none"});
    await wait("day",light[0]);
    view = await browser.newPage();
    view.setDefaultTimeout(4500);
    await view.goto(origin+"/reader.html?sample");
    const scale = view.locator("[name=contrast]");
    await scale.waitFor();
    assert.equal(await view.locator("#adjust").getAttribute("aria-expanded"),"true");
    assert.equal(await scale.inputValue(),"100");
    await scale.fill("50");
    await wait("day","rgb(72, 72, 72)");
    await tab.locator("article").evaluate((root,text)=>{
      const node = document.createElement("p");
      node.id="new";
      node.textContent = text.slice(0,-1);
      root.append(node);
    },text);
    await wait("new","rgb(72, 72, 72)");
    assert.equal(await tab.locator("#new").innerText(),text.slice(0,-1));
    await save({contrast:100});
    await view.waitForFunction(()=>document.querySelector("[name=contrast]").value==="100");
    await wait("new",light[0]);
    await tab.reload();
    await wait("day",light[0]);
    // Pages can inherit the browser canvas instead of painting a background.
    // Check the active scheme, including both orders of the keyword list.
    await tab.emulateMedia({colorScheme:"dark"});
    await tab.evaluate(() => {
      document.documentElement.style.colorScheme = "light dark";
      document.body.style.background = "transparent";
      document.body.style.color = "CanvasText";
    });
    await wait("day",dark[0]);
    assert.deepEqual(await colors("day"),dark);
    await tab.emulateMedia({colorScheme:"light"});
    await wait("day",light[0]);
    await tab.evaluate(() => document.documentElement.style.colorScheme = "dark light");
    await tab.emulateMedia({colorScheme:"dark"});
    await wait("day",dark[0]);
    await tab.emulateMedia({colorScheme:"light"});
    await wait("day",light[0]);
    await tab.evaluate(() => document.documentElement.style.colorScheme = "only dark");
    await wait("day",dark[0]);
    await save({enabled:false});
    await tab.locator("[data-boldlet]").first().waitFor({state:"detached"});
    assert.equal(await tab.locator("#day").innerText(),text);
    assert.equal(await tab.locator("#day").evaluate(el=>el.outerHTML),'<p id="day">'+text+'</p>');
  } finally {
    await view?.close();
    await tab.close();
    await controls.evaluate(()=>chrome.storage.local.clear());
    await save(prefs);
  }
}
