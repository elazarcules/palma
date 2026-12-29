import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
try{
 const evidence=[];
 for(const width of [320,390,600]){
  const p=await browser.newPage({viewport:{width,height:844},reducedMotion:"no-preference",colorScheme:"dark"}),errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto("http://127.0.0.1:4173/");await p.locator('html[data-boot="ready"]').waitFor();
  const read=()=>p.evaluate(()=>{const r=document.querySelector("#dock-navigation").getBoundingClientRect(),s=document.querySelector("#dock-surface").getBoundingClientRect();return {navBottom:r.bottom,navHeight:r.height,baseHeight:s.height,reserve:getComputedStyle(document.documentElement).getPropertyValue("--dock-reserve").trim()};});
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const base=await read();
  const samples=[];
  // Observe actual frame geometry across route selection and shelf opening,
  // not a screenshot-only comparison. No native keyboard emulation claim.
  const record=async(trigger)=>{await p.evaluate(()=>{window.__palmaShellFrames=[];const t=performance.now();function frame(){const r=document.querySelector("#dock-navigation").getBoundingClientRect();window.__palmaShellFrames.push({bottom:r.bottom,height:r.height,reserve:getComputedStyle(document.documentElement).getPropertyValue("--dock-reserve").trim()});if(performance.now()-t<400)requestAnimationFrame(frame);}requestAnimationFrame(frame);});await trigger();await p.waitForTimeout(440);samples.push(...await p.evaluate(()=>window.__palmaShellFrames));};
  await record(()=>p.locator('#mobile-nav [data-page="people"]').click());
  await record(()=>p.locator("#dock-grip").click());
  assert.equal(await p.locator("#dock-shelf").isVisible(),true);assert.equal(await p.locator("#dock-shelf").getByRole("button",{name:"ביטול וביצוע מחדש"}).count(),0);
  assert.equal(await p.locator("#dock-shelf").getByRole("button",{name:"תיק חדש",exact:true}).count(),1);
  await record(()=>p.keyboard.press("Escape"));
  await record(()=>p.locator("#omni-toggle").click());assert.equal(await p.locator("#omni").isVisible(),true);
  await record(()=>p.locator("#omni-toggle").click());
  assert.ok(samples.length>25);
  const maxDrift=Math.max(...samples.map(s=>Math.abs(s.bottom-base.navBottom))),maxHeightDrift=Math.max(...samples.map(s=>Math.abs(s.height-base.navHeight)));
  assert.ok(maxDrift<=1&&maxHeightDrift<=1&&samples.every(s=>s.reserve===base.reserve),JSON.stringify({width,base,maxDrift,maxHeightDrift}));
  await p.locator('#mobile-nav [data-page="today"]').click();assert.equal(await p.locator("#rhythm-heading > svg").count(),1);assert.equal(await p.locator("#rhythm-heading > :first-child").evaluate(n=>n.tagName.toLowerCase()),"svg");
  assert.equal(await p.locator("#rhythm-heading .palma-heading-label").count(),1);
  // Affordances are visible in both themes, not dependent on hover.
  for(const theme of ["light","dark"]){
   await p.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
   const control=p.locator("#fluid-focus-toggle");
   if(await control.count()){const s=await control.evaluate(n=>{const s=getComputedStyle(n);return {decoration:s.textDecorationLine,border:s.borderTopWidth};});assert.equal(s.decoration,"none");assert.equal(s.border,"1px");}
   await p.locator('#mobile-nav [data-page="matters"]').click();
   const badge=p.locator("#content .palma-semantic.pill").first();
   await badge.waitFor();
   assert.equal(await badge.evaluate(n=>n.tagName),"SPAN");
   assert.equal(await badge.evaluate(n=>getComputedStyle(n).borderTopWidth),"0px");
   assert.equal(await badge.evaluate(n=>getComputedStyle(n).cursor),"default");
   const band=await p.locator("#dock-surface").evaluate(n=>{const s=getComputedStyle(n,"::after");return {height:s.height,background:s.backgroundImage,pointer:s.pointerEvents};});
   assert.equal(band.height,"8px");assert.match(band.background,/gradient/);assert.equal(band.pointer,"none");
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.locator('#mobile-nav [data-page="today"]').click();
  }
  await p.locator("#attention-messages").click();const dlg=p.locator("#attention-dialog"),before=await dlg.boundingBox();await dlg.getByRole("button",{name:"פתיחת שיחה"}).first().click();const after=await dlg.boundingBox();assert.ok(Math.abs(before.height-after.height)<=1);
  if(process.env.PALMA_FLUID_EVIDENCE){await mkdir(process.env.PALMA_FLUID_EVIDENCE,{recursive:true});await p.screenshot({path:process.env.PALMA_FLUID_EVIDENCE+"/sse08-chat-"+width+".png",animations:"disabled"});}
  await p.keyboard.press("Escape");assert.deepEqual(errors,[]);evidence.push({width,base,frames:samples.length,maxDrift,maxHeightDrift});await p.close();
 }
 console.log("SSE-08 shell frame evidence",JSON.stringify(evidence));
 if(process.env.PALMA_FLUID_EVIDENCE)await writeFile(process.env.PALMA_FLUID_EVIDENCE+"/sse08-shell-frames.json",JSON.stringify(evidence,null,2));
}finally{await browser.close();}
