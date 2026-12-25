import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce"}),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.goto("http://127.0.0.1:4173/focus-lab.html");const heights=[],positions=[];
 for(const v of ["a","b","c"]){
  await p.locator("#variant").selectOption(v);await p.locator("#begin").click();
  const dialog=p.locator(".palma-action-dialog[open]"),input=dialog.getByLabel("סכום דוגמה (₪)");
  await input.fill("2400.00");const d=await dialog.boundingBox(),dock=await dialog.locator(".palma-action-dock").boundingBox();heights.push(d.height);positions.push(dock.y+dock.height-d.y);
  assert.equal(await dialog.getAttribute("data-attention-mode"),"execute");
  assert.equal(await dialog.evaluate(e=>getComputedStyle(e,"::backdrop").backgroundColor),"rgba(0, 0, 0, 0.48)");
  if(process.env.PALMA_FLUID_EVIDENCE){await mkdir(process.env.PALMA_FLUID_EVIDENCE,{recursive:true});await p.screenshot({path:process.env.PALMA_FLUID_EVIDENCE+"/sse07-focus-"+v+".png",animations:"disabled"});}
  await dialog.getByRole("button",{name:"סקירת טיוטה"}).click();await p.keyboard.press("Escape");await p.locator("#rating").selectOption("4");
 }
 assert.ok(heights[0]<heights[1]-100);assert.ok(Math.abs(heights[1]-heights[2])<2);
 assert.ok(positions[2]>positions[1]+100,"C locates the dock at the bottom");
 const results=JSON.parse(await p.locator("#results").textContent());assert.equal(results.length,3);assert.ok(results.every(r=>r.correctAmount&&r.outcome==="review"&&r.focusRating===4),JSON.stringify(results));
 await p.locator("#begin").click();await p.keyboard.press("Escape");for(let i=0;i<100&&JSON.parse(await p.locator("#results").textContent()).length!==4;i++)await new Promise(r=>setTimeout(r,20));assert.equal(JSON.parse(await p.locator("#results").textContent()).length,4,"cancelled trial is recorded once");const cancelled=JSON.parse(await p.locator("#results").textContent()).at(-1);assert.equal(cancelled.outcome,"cancel");assert.equal(cancelled.correctAmount,null);assert.deepEqual(errors,[]);
 await p.close();
}finally{await browser.close();}
