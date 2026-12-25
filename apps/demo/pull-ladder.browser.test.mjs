import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {mkdir} from "node:fs/promises";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:"dark",reducedMotion:"reduce"}),errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.goto("http://127.0.0.1:4173/");await page.locator('html[data-boot="ready"]').waitFor();
 const dial=page.locator(".palma-time-dial-compact");assert.ok((await dial.boundingBox()).height<=140,"compact height");
 await dial.getByRole("button",{name:"התחל מדידה",exact:true}).click();await dial.getByText("מדידה פעילה",{exact:true}).waitFor();
 assert.ok((await dial.boundingBox()).height<=140,"running compact height");
 await page.locator("#mobile-nav button[data-page=matters]").click();
 await page.getByRole("heading",{name:"תיקים",exact:true}).waitFor();
 // Real Chromium touch events, start on the non-interactive route heading.
 const cdp=await page.context().newCDPSession(page);
 const evidence=process.env.PALMA_FLUID_EVIDENCE;if(evidence)await mkdir(evidence,{recursive:true});
 const pocket=page.locator("#pull-preview"),shell=page.locator(".workspace-layout"),header=page.locator(".compact-header");
 async function pull(d,expected,{cancel=false}={}){
  await page.evaluate(()=>window.scrollTo(0,0));
  const before=await shell.boundingBox(),headBefore=await header.boundingBox();
  const box=await page.locator("#content h1").boundingBox(),x=Math.round(box.x+Math.min(50,box.width/2)),y=Math.round(box.y+box.height/2);
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y,id:1}]});
  for(let i=1;i<=8;i++)await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x,y:y+Math.round(d*i/8),id:1}]});
  await page.locator("#pull-preview strong").getByText(expected,{exact:true}).waitFor();
  const during=await shell.boundingBox(),headDuring=await header.boundingBox(),space=await pocket.boundingBox();
  assert.equal(await pocket.evaluate(e=>getComputedStyle(e).position),"static","refresh must occupy real layout space");
  assert.ok(space.height>20,"pull opens physical space");
  assert.ok(Math.abs(during.y-before.y-space.height)<2,"content follows the pocket");
  assert.ok(Math.abs(headBefore.y-headDuring.y)<1&&Math.abs(headBefore.height-headDuring.height)<1,"header stays anchored");
  assert.equal(await pocket.getAttribute("data-phase"),"drag");
  if(evidence&&page.viewportSize().width===390)await page.screenshot({path:evidence+"/pull-"+d+".png"});
  await cdp.send("Input.dispatchTouchEvent",{type:cancel?"touchCancel":"touchEnd",touchPoints:[]});
  if(!cancel&&d===120){await pocket.locator("strong").getByText("התצוגה רועננה",{exact:true}).waitFor();assert.equal(await pocket.getAttribute("data-phase"),"complete");if(evidence)await page.screenshot({path:evidence+"/pull-receipt.png"});}
  if(!cancel&&d===215)await pocket.locator("strong").getByText("חזרת להיום",{exact:true}).waitFor();
  await pocket.waitFor({state:"hidden"});assert.equal(await page.locator("html").getAttribute("data-pulling"),null);
 }
 await pull(75,"משוך לרענון");assert.equal(await page.locator("#main").getAttribute("data-page"),"matters");
 await pull(120,"רענון");assert.equal(await page.locator("#main").getAttribute("data-page"),"matters");
 await pull(350,"רענון עמוק");await page.locator("#reload-dialog").waitFor();await page.locator("#reload-cancel").click();assert.equal(await page.locator("#main").getAttribute("data-page"),"matters");
 await pull(215,"היום",{cancel:true});assert.equal(await page.locator("#main").getAttribute("data-page"),"matters");
 await pull(215,"היום");await dial.getByText("מדידה פעילה",{exact:true}).waitFor();
 await page.locator("#dock-grip").click();await page.locator("#dock-shelf").getByRole("button",{name:"רענון העמוד הנוכחי",exact:true}).click();await dial.getByText("מדידה פעילה",{exact:true}).waitFor();
 await page.setViewportSize({width:320,height:700});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await dial.getByRole("button",{name:"השהה פעילות",exact:true}).click();await dial.getByText("בהשהיה",{exact:true}).waitFor();
 await page.locator("#mobile-nav button[data-page=matters]").click();await pull(350,"רענון עמוק");await page.locator("#reload-dialog").waitFor();await page.locator("#reload-cancel").click();assert.equal(await page.locator("#main").getAttribute("data-page"),"matters");await page.locator("#mobile-nav button[data-page=today]").click();await dial.getByText("בהשהיה",{exact:true}).waitFor();await page.locator("#mobile-nav button[data-page=matters]").click();await pull(350,"רענון עמוק");await page.locator("#reload-dialog").waitFor();await Promise.all([page.waitForNavigation(),page.locator("#reload-confirm").click()]);await page.getByRole("heading",{name:"תיקים",exact:true}).waitFor();await page.locator("#mobile-nav button[data-page=today]").click();await dial.getByText("מוכן למדידה",{exact:true}).waitFor();
 const desktop=await browser.newPage({viewport:{width:1440,height:900}});await desktop.goto("http://127.0.0.1:4173/");await desktop.locator('html[data-boot="ready"]').waitFor();assert.equal(await desktop.locator("#pull-preview").isVisible(),false);assert.equal(await desktop.locator("#refresh-current").count(),0);await desktop.close();
 assert.deepEqual(errors,[]);console.log("Compact Time / Pull Ladder: touch thresholds, cancel, same-route refresh, retained clock, narrow and browser reload route");
}finally{await browser.close();}
