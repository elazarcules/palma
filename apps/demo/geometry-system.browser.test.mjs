import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
try{
 for(const [width,scheme] of [[320,"dark"],[390,"light"],[768,"dark"],[1440,"light"]]){
  const p=await browser.newPage({viewport:{width,height:900},colorScheme:scheme,reducedMotion:"reduce"});const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto("http://127.0.0.1:4173/");await p.locator('html[data-boot="ready"]').waitFor();const nav=width<700?"#mobile-nav":"#desktop-nav";
  const go=async name=>{await p.locator(nav+' [data-page="'+name+'"]').click();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+" overflow at "+width);};
  await go("today");await go("inbox");await go("matters");await go("people");await go("tools");
  const tiles=await p.locator(".palma-template-tile").evaluateAll(es=>es.map(e=>({tool:e.dataset.tool??"welcome",h:e.getBoundingClientRect().height,top:e.getBoundingClientRect().top,min:getComputedStyle(e).minBlockSize})));
  assert.equal(tiles.length,10);assert.ok(tiles.every(x=>x.h>=144&&parseFloat(x.min)>=144),`Tile geometry at ${width}: ${JSON.stringify(tiles)}`);for(const a of tiles)for(const b of tiles)if(Math.abs(a.top-b.top)<1)assert.ok(Math.abs(a.h-b.h)<1);
  await p.locator('[data-tool="finance"] button').click();
  const labels=await p.locator(".pf-metric .palma-semantic-label").evaluateAll(es=>es.map(e=>({role:e.dataset.role,text:e.textContent,icon:!!e.querySelector('svg[aria-hidden=true]')})));
  assert.deepEqual(labels.map(x=>x.role),["inflow","neutral","review","outflow"]);assert.ok(labels.every(x=>x.text&&x.icon));assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await go("tools");await p.locator('[data-tool="time"] button').click();
  assert.deepEqual(await p.locator(".row-item .palma-semantic").evaluateAll(es=>es.map(e=>e.dataset.role)),["appointment","deadline","factual","authority"]);await p.locator(".palma-time-picker select").first().selectOption("binding_deadline");assert.equal(await p.locator(".time-purpose-marker .palma-semantic").getAttribute("data-role"),"deadline");
  await go("tools");await p.locator('[data-tool="sheilta"] button').click();assert.ok(await p.locator(".sheilta .palma-page-heading").isVisible());
  await p.locator("#attention-messages").click();assert.ok(await p.locator("#attention-dialog .palma-attention-read-state.palma-semantic").count()>0);await p.keyboard.press("Escape");
  await p.emulateMedia({forcedColors:"active"});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);await p.close();
 }
}finally{await browser.close();}
