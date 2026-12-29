import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch();
try{
 const results=[];
 for(const width of [320,390,1440])for(const reducedMotion of ["no-preference","reduce"]){
  const p=await browser.newPage({viewport:{width,height:844},colorScheme:"dark",reducedMotion}),errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.goto("http://127.0.0.1:4173/");await p.locator('html[data-boot="ready"]').waitFor();
  const nav=width<700?"#mobile-nav":"#desktop-nav";
  const route=id=>p.locator(nav+' [data-page="'+id+'"]');
  async function poll(fn){for(let i=0;i<100;i++){if(await fn())return;await p.waitForTimeout(20);}throw new Error("Motion did not settle");}
  const settle=selector=>poll(()=>p.locator(selector).evaluate(n=>!n.getAnimations({subtree:true}).length));
  const sample=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  // Two competing disclosure requests before either transition can settle.
  await route("matters").click();await settle("#content");
  const cards=p.locator(".palma-matter-card");assert.ok(await cards.count()>=2);
  const group=await cards.evaluateAll(nodes=>{
   const t=nodes.slice(0,2).map(n=>n.querySelector("button[aria-expanded]"));
   t[0].click();t[1].click();t[0].click();t[1].click();
   return nodes.slice(0,2).map(n=>({expanded:n.dataset.expanded,aria:n.querySelector("button[aria-expanded]").getAttribute("aria-expanded"),inert:n.querySelector(".palma-card-disclosure").inert}));
  });
  assert.deepEqual(group,[{expanded:"false",aria:"false",inert:true},{expanded:"true",aria:"true",inert:false}]);
  await settle("#content");
  assert.ok(await cards.first().locator(".palma-card-disclosure").evaluate(n=>n.getBoundingClientRect().height<=1));
  assert.ok(await cards.nth(1).locator(".palma-card-disclosure").evaluate(n=>n.getBoundingClientRect().height>0));
  // Route replacement cancels the old geometry cue, without keeping its DOM.
  const routeResult=await p.evaluate(nav=>{
   const open=document.querySelector(".palma-row-action"),old=open.closest(".palma-matter-card");
   open.click();const first=document.querySelectorAll(".palma-continuity-cue").length;
   const second=document.querySelector(nav+' [data-page="people"]');second.click();
   const third=document.querySelector(nav+' [data-page="matters"]');third.click();
   return {first,page:document.querySelector("#main").dataset.page,oldConnected:old.isConnected,cues:document.querySelectorAll(".palma-continuity-cue").length};
  },nav);
  assert.equal(routeResult.page,"matters");assert.equal(routeResult.oldConnected,false);assert.ok(routeResult.first<=1);assert.equal(routeResult.cues,0);
  await settle("#content");
  if(width<700){
   const read=()=>p.locator("#dock-navigation").evaluate(n=>{const r=n.getBoundingClientRect();return {bottom:r.bottom,height:r.height,reserve:getComputedStyle(document.documentElement).getPropertyValue("--dock-reserve").trim()};});
   await sample();const base=await read();const frames=[];
   await p.evaluate(()=>{const grip=document.querySelector("#dock-grip"),omni=document.querySelector("#omni-toggle");grip.click();grip.click();grip.click();omni.click();omni.click();});
   for(let i=0;i<12;i++){await sample();frames.push(await read());}
   assert.ok(frames.every(x=>Math.abs(x.bottom-base.bottom)<=1&&Math.abs(x.height-base.height)<=1&&x.reserve===base.reserve),JSON.stringify({base,frames}));
   assert.equal(await p.locator("#dock-shelf").isVisible(),false);assert.equal(await p.locator("#omni").isVisible(),false);
   assert.equal(await p.locator("#dock-grip").getAttribute("aria-expanded"),"false");
   assert.equal(await p.locator("#omni-toggle").getAttribute("aria-expanded"),"false");
  }
  // Opening and closing a thread in the same event turn must not leave content or stale effects.
  const dm=await p.evaluate(()=>{
   document.querySelector("#attention-messages").click();const d=document.querySelector("#attention-dialog");
   const root=document.querySelector("#attention-content");root.querySelector("button").click();
   document.querySelector("#attention-close").click();
   return {open:d.open,text:root.textContent,children:root.childElementCount,animations:d.getAnimations({subtree:true}).length};
  });
  assert.deepEqual(dm,{open:false,text:"",children:0,animations:0});
  await route("today").click();await settle("#content");
  await p.locator("#fluid-focus-toggle").evaluate(b=>b.click());
  await p.emulateMedia({reducedMotion:"reduce"});
  await settle("#content");
  const disclosure=await p.locator(".palma-fluid-context").evaluate(n=>({inert:n.inert,height:n.getBoundingClientRect().height,animations:n.getAnimations().length}));
  assert.equal(disclosure.inert,false);assert.ok(disclosure.height>0);assert.equal(disclosure.animations,0);
  // Navigate to protection settings using the existing route control.
  await p.evaluate(()=>sessionStorage.setItem("palma-preview-route-v1",JSON.stringify({key:"personal",page:"settings",matter:null})));
  await p.reload();await p.locator('html[data-boot="ready"]').waitFor();
  await p.locator("#privacy").click();
  assert.equal(await p.locator("html").getAttribute("data-protection"),"privacy");
  assert.equal(await p.locator(".palma-continuity-cue").count(),0);assert.equal(await p.locator(".palma-matter-card,.palma-dm-bubble,.palma-chat-answer").count(),0);
  assert.equal(await p.locator("#attention-content").textContent(),"");
  await p.locator("#resume").click();
  assert.equal(await p.locator("html").getAttribute("data-protection"),"normal");
  assert.deepEqual(errors,[]);results.push({width,reducedMotion,rapidDisclosure:true,routeReplacement:true,modalCleanup:true,reducedMotionChange:true,privacy:true,dock:width<700});await p.close();
 }
 console.log("Rapid interaction acceptance",JSON.stringify(results));
}finally{await browser.close();}
