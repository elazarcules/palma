import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch();
try{
 for(const width of [390,1440])for(const reducedMotion of ["no-preference","reduce"]){
  const p=await browser.newPage({viewport:{width,height:900},colorScheme:"dark",reducedMotion});
  const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto("http://127.0.0.1:4173/");await p.locator('html[data-boot="ready"]').waitFor();
  async function open(trigger,selector){
   await trigger.scrollIntoViewIfNeeded();
   const result=await trigger.evaluate((button,selector)=>{
    button.click();
    const d=document.querySelector(selector);
    const animations=d?.getAnimations().filter(a=>a.effect?.target===d)??[];
    const a=animations.find(a=>a.effect.getKeyframes().some(k=>k.transform==="translateY(6px)"));
    return {open:d?.open,focus:d?.contains(document.activeElement),duration:a?.effect.getTiming().duration??null,frames:a?.effect.getKeyframes().map(k=>({opacity:k.opacity,transform:k.transform}))??[],count:animations.length};
   },selector);
   assert.equal(result.open,true,selector);assert.equal(result.focus,true,selector);
   if(reducedMotion==="reduce"){assert.equal(result.count,0,selector);}else{
    assert.equal(result.duration,280,selector);assert.equal(result.frames[0].transform,"translateY(6px)");assert.equal(result.frames.at(-1).transform,"none");
   }
   await p.keyboard.press("Escape");
   const state=await p.evaluate(selector=>{const d=document.querySelector(selector);return {open:!!d?.open,animations:d?.getAnimations().length??0};},selector);
   assert.deepEqual(state,{open:false,animations:0},selector);
  }
  await open(p.locator("#workspace"),"#workspace-dialog");
  await open(p.locator("#attention-alerts"),"#attention-dialog");
  await open(p.locator("#attention-messages"),"#attention-dialog");
  // Use the existing synthetic route restoration instead of depending on dock order.
  await p.evaluate(()=>sessionStorage.setItem("palma-preview-route-v1",JSON.stringify({key:"personal",page:"matters",matter:null})));
  await p.reload();await p.locator('html[data-boot="ready"]').waitFor();
  await p.locator(".palma-row-action").first().click();
  await p.locator('#main[data-page="matter"]').waitFor();
  await open(p.getByRole("button",{name:"ייצוא תקציר תיק",exact:true}).first(),"dialog.panel[open]");
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log("Dialog motion: shared native entrance across workspace, alerts, messages and export; reduced motion and immediate Escape closure.");
}finally{await browser.close();}
