import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch();
try{
 for(const reducedMotion of ["no-preference","reduce"]){
  const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion,colorScheme:"dark"});
  await p.goto("http://127.0.0.1:4173/");await p.locator('html[data-boot="ready"]').waitFor();
  async function exercise(toggle,detail){
   await toggle.click();assert.equal(await toggle.getAttribute("aria-expanded"),"true");
   assert.equal(await detail.evaluate(n=>n.inert),false);
   await p.waitForTimeout(450);const open=await detail.evaluate(n=>({height:n.getBoundingClientRect().height,visibility:getComputedStyle(n).visibility,duration:getComputedStyle(n).transitionDuration}));
   assert.ok(open.height>0);assert.equal(open.visibility,"visible");
   await toggle.click();assert.equal(await toggle.getAttribute("aria-expanded"),"false");assert.equal(await detail.evaluate(n=>n.inert),true);
   if(reducedMotion==="no-preference")assert.equal(await detail.evaluate(n=>getComputedStyle(n).visibility),"visible");
   await p.waitForTimeout(450);assert.ok(await detail.evaluate(n=>n.getBoundingClientRect().height<=1&&getComputedStyle(n).visibility==="hidden"));
   return open.duration;
  }
  const today=await exercise(p.locator("#fluid-focus-toggle"),p.locator(".palma-fluid-context"));
  await p.locator('#mobile-nav [data-page="matters"]').click();
  const card=p.locator(".palma-matter-card").first(),toggle=card.getByRole("button",{name:/^פרטים ·/});
  const list=await exercise(toggle,card.locator(".palma-card-disclosure"));assert.equal(today,list);
  await p.close();
 }
}finally{await browser.close();}
