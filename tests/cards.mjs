import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = resolve("dist/site");
const out = resolve(process.env.BOLDLET_OUTPUT || "output/cards");
await mkdir(out,{recursive:true});
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,channel:"chromium"});
const sample = "Every Thursday, Nora took the long way home. The bridge was faster, but on the water she could watch the town grow small enough to hold in one hand.";
const speech = "The rescue team sent support to a small town last night. They stopped talking and listened to the sound of the rain.";
async function run(disk) {
  const page = await browser.newPage({viewport:{width:1280,height:850},reducedMotion:"reduce",locale:"zh-CN"});
  const errors = [], requests = [];
  page.setDefaultTimeout(5000);
  page.on("pageerror",err => errors.push(err.message));
  page.on("request",request => requests.push(request.url()));
  if (!disk) await page.route("**/*",route => {
    const url = new URL(route.request().url());
    const file = resolve(root,url.pathname.slice("/demo/".length));
    if (url.origin !== "https://cards.test" || !file.startsWith(root+"/")) return route.abort();
    return route.fulfill({path:file});
  });
  // Instrument only our disposable page. Never touch the system clipboard or
  // actually share anything when testing the file handoff.
  await page.addInitScript(() => {
    window.compressions = 0;
    const capture = async (channel, file) => {
      const bytes = new DataView(await file.arrayBuffer());
      window[channel] = [file.type,bytes.getUint32(16),bytes.getUint32(20)];
    };
    Object.defineProperties(navigator,{
      clipboard:{value:{write:async ([item])=>capture("copiedPNG",await item.getType("image/png"))}},
      canShare:{value:()=>true},
      share:{value:async data=>{
        if (Object.keys(data).join(",") !== "files" || data.files.length !== 1) throw new Error("unexpected share data");
        await capture("sharedPNG",data.files[0]);
      }},
    });
    window.timings = [];
    const record = stage => window.timings.push([stage,Math.round(performance.now()),document.visibilityState]);
    document.addEventListener("click",e=>{ if(e.target.matches("[data-save]")) record("button"); });
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function() { record("anchor"); return click.call(this); };
    const original = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function(...args) {
      window.compressions++;
      record("disk");
      return original.apply(this,args);
    };
    const Worker = window.Worker;
    window.Worker = class extends Worker {
      constructor(url,...other) {
        super(url,...other);
        if (String(url).endsWith("card-png.js")) {
          window.compressions++;
          record("worker");
          this.addEventListener("message",()=>record("finish"));
        }
      }
    };
  });
  const url = disk ? pathToFileURL(resolve(root,"zh.html")).href : "https://cards.test/demo/index.html";
  await page.goto(url);
  const field = s => page.locator(".card-editor " + s);
  const choose = (name,value) => field('[name="card-' + name + '"][value="' + value + '"]').check();
  const change = name => field("[name=card-"+name+"]").click();
  const ready = () => field("[data-save]:enabled").waitFor();
  const rendered = () => field("canvas").evaluate(c => {
    const ctx = c.getContext("2d");
    const rgba = new Uint32Array(ctx.getImageData(0,0,c.width,c.height).data.buffer);
    const pixels = rgba.filter(px => px !== rgba[0]);
    return {width:c.width,height:c.height, paper:rgba[0],ink:pixels.length,
      blue:pixels.some(p=>p===0xffff840a),edge:rgba.slice(c.width*(c.height-156)).some(p=>p!==rgba[0])};
  });
  const shot = async name => {
    if (!disk) return;
    await ready();
    await page.mouse.move(8,8);
    await page.screenshot({path:out+"/"+name+".png"});
  };
  async function download(ratio, name) {
    await ready();
    const [image] = await Promise.all([page.waitForEvent("download"),field("[data-save]").click()]);
    const bytes = await readFile(await image.path());
    assert.equal(bytes.subarray(1,4).toString(),"PNG");
    assert.equal(bytes.readUInt32BE(16),1440);
    assert.equal(bytes.readUInt32BE(20),{"1:1":1440,"3:4":1920,"9:16":2560}[ratio]);
    assert.equal(image.suggestedFilename(),"boldlet-"+ratio.replace(":","x")+".png");
    if (disk) await image.saveAs(out + "/" + name + ".png");
    return bytes;
  }

  try {
    assert.ok(requests.every(r=>!/tagger\.js|english\.js|sounds\.js/.test(r)));
    const before = await page.evaluate(()=>JSON.stringify(localStorage));
    await page.locator(".prose p").nth(1).evaluate(p=>getSelection().selectAllChildren(p));
    await page.locator("#make-card").click();
    await ready();
    assert.equal(await field("textarea").inputValue(),sample);
    assert.equal(await field("[name=card-mode]:checked").inputValue(),"groups");
    assert.equal(await field("[name=card-linking]").isChecked(),false);
    assert.equal(await field("[name=card-ratio]:checked").inputValue(),"3:4");
    assert.equal(await field("canvas").count(),1);
    await shot("editor");
    assert.equal(await page.evaluate(()=>window.compressions),0);
    const initial = await download("3:4","phrase-3x4");
    await field("[data-copy]").click();
    await page.waitForFunction(()=>window.copiedPNG);
    await field("[data-share]").click();
    await page.waitForFunction(()=>window.sharedPNG);
    for (const image of await page.evaluate(()=>[window.copiedPNG,window.sharedPNG])) {
      assert.deepEqual(image,["image/png",1440,1920]);
    }
    assert.equal(await page.evaluate(()=>window.compressions),1,"copy, save and share reuse one PNG");
    assert.ok((await rendered()).ink > 1000);
    assert.ok((await rendered()).edge);
    assert.equal((await rendered()).blue,false);
    await choose("ratio","1:1");
    await choose("paper","cream");
    await change("emphasis");
    assert.ok(await field("[name=card-mode]").first().isDisabled());
    assert.equal(await page.evaluate(()=>window.compressions),1);
    await download("1:1","original-1x1");
    assert.equal((await rendered()).paper,0xffe9fbfe);
    await shot("editor-square");
    await change("logo");
    await field("[type=text]").fill("");
    await ready();
    assert.equal((await rendered()).edge,false);
    await field("textarea").fill(speech);
    await change("linking");
    await ready();
    assert.ok((await rendered()).blue,"speech marks with emphasis off");
    await change("emphasis");
    await choose("mode","starts");
    await choose("strength","strong");
    await choose("ratio","9:16");
    await choose("paper","night");
    await ready();
    await download("9:16","speech-9x16");
    assert.equal((await rendered()).paper,0xff1d1616);
    assert.ok((await rendered()).blue);
    await shot("editor-tall");
    await choose("mode","words");
    await choose("strength","light");
    await change("linking");
    await ready();
    assert.equal((await rendered()).blue,false);
    await choose("ratio","3:4");
    await choose("paper","white");
    await change("logo");
    await field("textarea").fill(sample);
    await field("[type=text]").fill("The last ferry");
    await choose("strength","balanced");
    await choose("mode","groups");
    assert.ok(initial.equals(await download("3:4","phrase-3x4")),"same settings should reproduce the PNG");
    await field("textarea").fill("X".repeat(561));
    await field("textarea[aria-invalid=true]").waitFor();
    assert.equal(await field("[data-save]").isDisabled(),true);
    await field("textarea").fill("This is another sentence. ".repeat(18));
    await choose("ratio","1:1");
    await ready();
    assert.equal((await rendered()).height,1440);
    await field("textarea").fill("The line.\n".repeat(40));
    await field(".card-sheet [role=status]").waitFor();
    assert.equal(await field("[data-save]").isDisabled(),true);
    await field("textarea").fill("   ");
    await field(".card-sheet [role=status]").waitFor();
    assert.equal(await field("[data-save]").isDisabled(),true);
    await field("textarea").fill(sample);
    await field("[type=text]").fill("<b>Not markup</b>");
    await ready();
    assert.equal(await field("b").count(),0);
    await field("[type=text]").fill("The last ferry");
    await field("[type=text]").blur();
    await ready();
    for(const width of [320,375,430,740,768,1024,1440]) {
      await page.setViewportSize({width,height:width<760 ? 790 : 720});
      assert.ok(await page.locator(".card-editor").evaluate(el=>el.scrollWidth<=el.clientWidth+1), "no overflow at "+width);
      assert.ok(await field("canvas").evaluate(c=> Math.abs(c.clientWidth-c.clientHeight)<2), "square preview at "+width);
      if(width===375) await shot("editor-small");
    }
    await page.keyboard.press("Escape");
    await page.locator(".card-editor").waitFor({state:"detached"});
    assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),before);
    assert.equal(page.url().includes("rescue"),false);
    assert.ok(requests.every(r => !/rescue|Nora|markup/.test(r) && (disk ? r.startsWith("file:") : r.startsWith("https://cards.test/demo/"))));
    assert.deepEqual(errors,[]);
    console.log("Cards passed: 3 exact PNG ratios, no clipping at 7 widths, ink, speech, source, logo, no changes to preferences,",disk?"file://":"HTTPS");
  } catch(error) {
    console.error(await page.evaluate(()=>({events:window.timings, status:document.querySelector(".card-options [role=status]")?.textContent,
      busy:document.querySelector("[data-save]")?.disabled,clock:Math.round(performance.now())})),errors);
    throw error;
  } finally { await page.close(); }
}
try { await run(true); await run(false); } finally { await browser.close(); }
