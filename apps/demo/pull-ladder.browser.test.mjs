import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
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
 async function pull(d,expected,{cancel=false}={}){
  await page.evaluate(()=>window.scrollTo(0,0));
  const box=await page.locator("#content h1").boundingBox(),x=Math.round(box.x+Math.min(50,box.width/2)),y=Math.round(box.y+box.height/2);
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y,id:1}]});
  for(let i=1;i<=8;i++)await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x,y:y+Math.round(d*i/8),id:1}]});
  await page.locator("#pull-preview strong").getByText(expected,{exact:true}).waitFor();
  await cdp.send("Input.dispatchTouchEvent",{type:cancel?"touchCancel":"touchEnd",touchPoints:[]});await page.locator("#pull-preview").waitFor({state:"hidden"});
 }
 await pull(90,"רענון");assert.equal(await page.locator("#main").getAttribute("data-page"),"matters");
 await pull(250,"רענון עמוק");assert.equal(await page.locator("#reload-dialog").isVisible(),false);assert.equal(await page.locator("#main").getAttribute("data-page"),"matters");
 await pull(170,"היום",{cancel:true});assert.equal(await page.locator("#main").getAttribute("data-page"),"matters");
 await pull(170,"היום");await dial.getByText("מדידה פעילה",{exact:true}).waitFor();
 await page.locator("#dock-grip").click();await page.locator("#dock-shelf").getByRole("button",{name:"רענון העמוד הנוכחי",exact:true}).click();await dial.getByText("מדידה פעילה",{exact:true}).waitFor();
 await page.setViewportSize({width:320,height:700});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await dial.getByRole("button",{name:"השהה פעילות",exact:true}).click();await dial.getByText("בהשהיה",{exact:true}).waitFor();
 await page.locator("#mobile-nav button[data-page=matters]").click();await pull(250,"רענון עמוק");assert.equal(await page.locator("#main").getAttribute("data-page"),"matters");await page.locator("#mobile-nav button[data-page=today]").click();await dial.getByText("בהשהיה",{exact:true}).waitFor();await page.locator("#mobile-nav button[data-page=matters]").click();await page.locator("#dock-grip").click();await page.locator("#dock-shelf").getByRole("button",{name:"טעינה מחדש",exact:true}).click();await page.locator("#reload-dialog").waitFor();await Promise.all([page.waitForNavigation(),page.locator("#reload-confirm").click()]);await page.getByRole("heading",{name:"תיקים",exact:true}).waitFor();await page.locator("#mobile-nav button[data-page=today]").click();await dial.getByText("מוכן למדידה",{exact:true}).waitFor();
 assert.deepEqual(errors,[]);console.log("Compact Time / Pull Ladder: touch thresholds, cancel, same-route refresh, retained clock, narrow and browser reload route");
}finally{await browser.close();}
