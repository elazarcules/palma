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
 const host=p.locator(".palma-schedule-adjustment"),slider=host.getByRole("slider"),apply=host.getByRole("button",{name:"החלת שינוי בדמו"}),reset=host.getByRole("button",{name:"ביטול",exact:true});
 await slider.waitFor();assert.equal(await slider.inputValue(),"600");assert.equal(await apply.isDisabled(),true);
 const track=host.locator(".palma-adjust-track");await track.scrollIntoViewIfNeeded();const before=await track.boundingBox();
 await slider.focus();await slider.press("ArrowRight");assert.equal(await slider.inputValue(),"605");assert.match(await slider.getAttribute("aria-valuetext"),/10:05, 60 דקות/);
 await host.getByRole("button",{name:"שינוי שעת התחלה",exact:true}).click();assert.equal(await slider.inputValue(),"600");assert.equal(await apply.isDisabled(),true);
 await slider.focus();await slider.press("ArrowRight");assert.match(await slider.getAttribute("aria-valuetext"),/10:05, 55 דקות/);
 await slider.press("Escape");assert.equal(await slider.inputValue(),"600");assert.equal(await apply.isDisabled(),true);
 await host.getByRole("button",{name:"שינוי שעת סיום",exact:true}).click();await slider.focus();await slider.press("ArrowRight");assert.match(await slider.getAttribute("aria-valuetext"),/11:05, 65 דקות/);
 await apply.click();assert.equal(await apply.isDisabled(),true);
 await host.getByRole("button",{name:"הזזת אירוע",exact:true}).click();await slider.scrollIntoViewIfNeeded();
 const box=await slider.boundingBox();await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.mouse.move(box.x+box.width-20,box.y+box.height/2,{steps:8});await p.mouse.up();assert.ok(Number(await slider.inputValue())>600);assert.match(await slider.getAttribute("aria-valuetext"),/65 דקות/);
 await reset.click();assert.equal(await slider.inputValue(),"600");
 const after=await track.boundingBox();assert.ok(Math.abs(after.width-before.width)<=1&&Math.abs(after.height-before.height)<=1);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);await p.close();
 }
 console.log("Schedule adjustment: move, resize both edges, keyboard, pointer, cancellation and stable track at three widths.");
}finally{await browser.close();}
