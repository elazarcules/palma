import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch();
try{
 for(const [width,scheme] of [[320,"dark"],[390,"light"],[1440,"dark"]]){
 const p=await browser.newPage({viewport:{width,height:900},colorScheme:scheme,reducedMotion:"reduce"}),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.goto("http://127.0.0.1:4173/");await p.locator('html[data-boot="ready"]').waitFor();
 await p.evaluate(()=>sessionStorage.setItem("palma-preview-route-v1",JSON.stringify({key:"personal",page:"time",matter:null})));
 await p.reload();await p.locator('html[data-boot="ready"]').waitFor();
 const host=p.locator(".palma-schedule-split:not(.palma-schedule-adjustment)"),slider=host.getByRole("slider"),apply=host.getByRole("button",{name:"החלת שינוי"}),cancel=host.getByRole("button",{name:"ביטול",exact:true});
 await slider.waitFor();assert.equal(await slider.inputValue(),"630");assert.equal(await apply.isDisabled(),true);
 assert.equal(await host.locator(".palma-split-delta").textContent(),"");assert.match(await host.locator(".palma-split-heading").innerText(),/יומן דמה/);
 const track=host.locator(".palma-split-track"),before=await track.boundingBox();
 await slider.focus();await slider.press("ArrowRight");assert.equal(await slider.inputValue(),"635");assert.equal(await apply.isEnabled(),true);
 assert.match(await host.locator(".palma-split-delta").textContent(),/5 דקות/);
 await cancel.click();assert.equal(await slider.inputValue(),"630");assert.equal(await host.locator(".palma-split-delta").textContent(),"");
 await slider.press("ArrowLeft");assert.equal(await slider.inputValue(),"625");await apply.click();assert.equal(await apply.isDisabled(),true);
 await slider.press("End");assert.equal(await slider.inputValue(),"650");await slider.press("Escape");assert.equal(await slider.inputValue(),"625");
 const box=await slider.boundingBox();await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.mouse.move(box.x+box.width-30,box.y+box.height/2,{steps:10});await p.mouse.up();assert.ok(Number(await slider.inputValue())>=640);
 await cancel.click();assert.equal(await slider.inputValue(),"625");
 const after=await track.boundingBox();assert.ok(Math.abs(after.width-before.width)<=1);assert.ok(Math.abs(after.height-before.height)<=1);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);await p.close();
 }
}finally{await browser.close();}
