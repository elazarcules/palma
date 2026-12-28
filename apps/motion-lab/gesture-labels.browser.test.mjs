import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch();
try{
 for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});
  const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto(pathToFileURL(resolve("apps/motion-lab/gesture-44.html")).href);
  const tiles=p.locator("button.tile");
  assert.equal(await tiles.count(),60);
  const labels=await tiles.locator("b").allTextContents();
  assert.equal(labels.length,60);
  assert.ok(labels.every(label=>label.trim()&&!/\p{Extended_Pictographic}/u.test(label)));
  assert.equal(await tiles.locator("svg").count(),60);
  const hand=p.locator('button.tile[data-id="thanks"]');
  await hand.click();assert.equal(await p.locator("#title").textContent(),"תודה");
  assert.equal(await hand.getAttribute("aria-pressed"),"true");
  const wave=p.locator('button.tile[data-id="wave"]');
  await wave.focus();await wave.press("Enter");assert.equal(await p.locator("#title").textContent(),"שלום");
  assert.equal(await hand.getAttribute("aria-pressed"),"false");
  assert.equal(await wave.getAttribute("aria-pressed"),"true");
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log("Gesture library: 60 SVG previews, text-only names, selection and keyboard activation at 390/1440.");
}finally{await browser.close();}
