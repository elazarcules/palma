import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch();
try{
 for(const reducedMotion of ["no-preference","reduce"]){
  const p=await browser.newPage({viewport:{width:1440,height:900},colorScheme:"dark",reducedMotion});
  const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto("http://127.0.0.1:4173/");await p.locator('html[data-boot="ready"]').waitFor();
  async function poll(fn){for(let i=0;i<100;i++){if(await fn())return;await p.waitForTimeout(20);}throw new Error("Motion did not settle");}
  const go=async route=>{await p.locator('#desktop-nav [data-page="'+route+'"]').click();await poll(()=>p.evaluate(()=>!document.querySelector("#content").getAnimations({subtree:true}).length));};
  async function entry(trigger){
   await trigger.scrollIntoViewIfNeeded();
   const result=await trigger.evaluate(button=>{
    const rect=button.getBoundingClientRect(),x=Math.max(0,rect.left),y=Math.max(0,rect.top),width=Math.min(innerWidth,rect.right)-x,height=Math.min(innerHeight,rect.bottom)-y;
    button.click();
    const cue=document.querySelector(".palma-continuity-cue"),a=cue?.getAnimations()[0],first=a?.effect.getKeyframes()[0];
    return {route:document.querySelector("#main").dataset.page,expected:{x,y,width,height},frame:first?{x:parseFloat(first.left),y:parseFloat(first.top),width:parseFloat(first.width),height:parseFloat(first.height)}:null,duration:a?.effect.getTiming().duration??null,contents:cue?.textContent??"",children:cue?.childElementCount??0};
   });
   assert.equal(result.route,"matter");assert.equal(result.contents,"");assert.equal(result.children,0);
   if(reducedMotion==="reduce"){assert.equal(result.frame,null);return;}
   assert.equal(result.duration,280);assert.ok(result.frame);
   for(const k of Object.keys(result.expected))assert.ok(Math.abs(result.expected[k]-result.frame[k])<1,k+" entry origin");
   await poll(()=>p.evaluate(()=>!document.querySelector(".palma-continuity-cue")));
  }
  await go("matters");await entry(p.locator(".palma-row-action").first());
  await p.getByRole("button",{name:"כל התיקים",exact:true}).click();
  assert.equal(await p.evaluate(()=>document.activeElement?.classList.contains("palma-row-action")),true);
  await go("today");await p.locator("#fluid-focus-toggle").click();await poll(()=>p.evaluate(()=>!document.querySelector(".palma-fluid-context").getAnimations().length));
  await entry(p.getByRole("button",{name:"פתיחת התיק",exact:true}));
  await go("people");const related=p.getByRole("button",{name:"תיק קשור",exact:true}).first();assert.ok(await related.count());await entry(related);
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log("Matter entry: common anchored 280ms recipe, immediate routes, reduced motion and return focus.");
}finally{await browser.close();}
