import assert from "node:assert/strict";
import {assertSemanticPillColors,assertPaletteContrast} from "../../packages/design-system/semantic-cascade.browser.mjs";
import {mkdir,writeFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
async function poll(fn,ms=2000){const end=Date.now()+ms;do{if(await fn())return;await new Promise(r=>setTimeout(r,16));}while(Date.now()<end);assert.fail("Timed out waiting for visual state");}
try{
 for(const [width,scheme] of [[320,"dark"],[390,"light"],[768,"dark"],[1440,"light"]]){
  const p=await browser.newPage({viewport:{width,height:900},colorScheme:scheme,reducedMotion:"reduce"});const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto("http://127.0.0.1:4173/");await p.locator('html[data-boot="ready"]').waitFor();const nav=width<700?"#mobile-nav":"#desktop-nav";
  const audit=async()=>{
   const failures=await p.locator("#content").evaluate(host=>{
    const bad=[];
    for(const n of host.querySelectorAll(".pill:not(button):not(a):not([role=button]):not([role=link])")){
     const s=getComputedStyle(n);if(s.borderTopWidth!=="0px"||s.cursor==="pointer")bad.push("metadata:"+n.textContent);
    }
    for(const n of host.querySelectorAll("button.quiet")){
     if(n.disabled||!n.getClientRects().length||!n.textContent.trim()||n.closest(".palma-time-dial")||n.matches(".nav-button,.palma-fluid-agenda-grab,.palma-icon-button,[aria-pressed],[data-action-kind]"))continue;
     const s=getComputedStyle(n);if(!s.textDecorationLine.includes("underline")&&(parseFloat(s.borderTopWidth)===0||s.borderTopColor==="rgba(0, 0, 0, 0)"||s.borderTopStyle==="none"))bad.push("action:"+n.textContent);
    }
    return bad;
   });assert.deepEqual(failures,[]);
  };
  const go=async name=>{await p.locator(nav+' [data-page="'+name+'"]').click();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+" overflow at "+width);await audit();};
  await go("today");await assertSemanticPillColors(p);await assertPaletteContrast(p);assert.equal(await p.locator("#main").getAttribute("data-attention-mode"),"browse");
  const board=p.locator(".palma-fluid-today"),focus=board.locator(".palma-fluid-focus"),dial=board.locator(".palma-time-dial");
  assert.equal(await board.count(),1);assert.equal(await focus.count(),1);assert.equal(await dial.count(),1);
  const focusStyle=await focus.evaluate(e=>{const s=getComputedStyle(e);return {image:s.backgroundImage,shadow:s.boxShadow};});
  assert.deepEqual(focusStyle,{image:"none",shadow:"none"});
  const taskHeading=focus.getByRole("heading",{level:2});
  assert.ok(await taskHeading.isVisible());
  const taskType=await taskHeading.evaluate(n=>{const s=getComputedStyle(n);return {size:parseFloat(s.fontSize),line:parseFloat(s.lineHeight),weight:s.fontWeight,wrap:s.overflowWrap};});
  assert.ok(Math.abs(taskType.line/taskType.size-1.24)<.01);assert.equal(taskType.weight,"650");assert.equal(taskType.wrap,"anywhere");
 assert.ok(await focus.getByRole("button",{name:"סקירה והשלמה",exact:true}).isEnabled());
  assert.equal(await p.locator(".palma-fluid-links .row-item").count(),2);
  // Craft gate: real context and task counts are placed in their respective work regions.
  assert.equal(await focus.locator(".palma-fluid-kicker").count(),0);
  assert.ok((await p.locator(".palma-fluid-agenda-head .palma-section-label p").innerText()).includes("פתוח"));
  assert.equal(await p.locator("#content>.palma-page-heading p").count(),0);
  assert.ok(await focus.locator("#fluid-focus-toggle").evaluate(e=>e.getBoundingClientRect().height>=48));
  assert.equal(await p.locator(".palma-fluid-agenda .palma-fluid-row-mark").first().evaluate(e=>getComputedStyle(e).backgroundColor),"rgba(0, 0, 0, 0)");

  const fb=await focus.boundingBox(),db=await dial.boundingBox();
  if(width>=1440){assert.ok(Math.abs(fb.y-db.y)<2,"wide focus and timer share a stable top edge");assert.ok(db.height<=fb.height,"timer remains compact rather than stretching to the task height");}
  else assert.ok(fb.y+fb.height<=db.y+1,"narrow focus precedes timer");
  assert.ok(await focus.getByRole("button",{name:"סקירה והשלמה",exact:true}).evaluate(e=>e.getBoundingClientRect().height>=48));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.equal(await focus.evaluate(e=>e.getAnimations().length),0,"OS reduced motion leaves primary surface static");
  const evidence=process.env.PALMA_FLUID_EVIDENCE;
  if(evidence){await mkdir(evidence,{recursive:true});await p.screenshot({path:evidence+"/today-"+width+"-"+scheme+".png",fullPage:true,animations:"disabled"});}
  const toggle=focus.locator("#fluid-focus-toggle"),detail=focus.locator("#fluid-focus-context");
  assert.equal(await toggle.getAttribute("aria-expanded"),"false");
  assert.ok(await detail.evaluate(e=>e.inert));assert.equal(await detail.getAttribute("aria-hidden"),"true");
  assert.equal(await p.locator(".palma-fluid-agenda .row-item").count(),3);
  const initialHeight=(await focus.boundingBox()).height;
   const notice=p.locator("#palma-announcement");assert.ok((await notice.boundingBox()).height<=96,"announcement remains compact after full-page capture");
  await toggle.click();assert.equal(await focus.getAttribute("data-attention-mode"),"inspect");assert.equal(await toggle.getAttribute("aria-expanded"),"true");assert.equal(await detail.evaluate(e=>e.inert),false);
  assert.ok((await focus.boundingBox()).height>initialHeight+35,"same surface grows to show real context");
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(evidence)await p.screenshot({path:evidence+"/today-expanded-"+width+"-"+scheme+".png",fullPage:true,animations:"disabled"});
  const detailContrast=await detail.locator(".palma-fluid-context-inner").evaluate(e=>{
   const luminance=color=>{const rgb=color.match(/[\d.]+/g).slice(0,3).map(v=>{const c=Number(v)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
   const contrast=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
   const bg=getComputedStyle(e).backgroundColor;
   return [...e.querySelectorAll("h3,p,button")].map(n=>({text:n.textContent,ratio:contrast(getComputedStyle(n).color,n.matches("button")?getComputedStyle(n).backgroundColor:bg)}));
  });
  assert.ok(detailContrast.every(x=>x.ratio>=4.5),"task context contrast "+JSON.stringify(detailContrast));
  const boundary=await detail.locator(".palma-fluid-context-inner").evaluate(e=>{const s=getComputedStyle(e),parent=getComputedStyle(e.closest(".palma-fluid-focus"));return {background:s.backgroundColor,parent:parent.backgroundColor,top:s.borderBlockStartWidth,bottom:s.borderBlockEndWidth,space:s.paddingBlockStart,margin:s.marginBlockStart,radius:s.borderTopLeftRadius};});
  assert.equal(boundary.background,boundary.parent);assert.equal(boundary.top,"1px");assert.equal(boundary.bottom,"0px");assert.equal(boundary.space,"8px");assert.equal(boundary.margin,"0px");assert.equal(boundary.radius,"0px");
  await detail.getByRole("button",{name:"פתיחת התיק",exact:true}).focus();
  await p.keyboard.press("Escape");assert.equal(await toggle.getAttribute("aria-expanded"),"false");
  assert.ok(await toggle.evaluate(e=>e===document.activeElement));assert.ok(await detail.evaluate(e=>e.inert));
  assert.ok(Math.abs((await focus.boundingBox()).height-initialHeight)<2);
  const expand=p.getByRole("button",{name:"הרחבת סדר היום",exact:true}),agenda=p.locator(".palma-fluid-agenda"),dialog=p.locator("#fluid-agenda-dialog");
  const original=await agenda.elementHandle();await expand.click();assert.equal(await dialog.evaluate(e=>e.open),true);assert.equal(await dialog.getAttribute("data-attention-presentation"),"modal");assert.equal(await dialog.getAttribute("data-attention-mode"),"inspect");
  assert.ok(await original.evaluate(e=>e.parentElement.id==="fluid-agenda-dialog"));assert.equal(await agenda.count(),1);
  if(evidence)await p.screenshot({path:evidence+"/agenda-expanded-"+width+"-"+scheme+".png",fullPage:true,animations:"disabled"});
  await p.keyboard.press("Escape");assert.equal(await dialog.evaluate(e=>e.open),false);assert.ok(await original.evaluate(e=>e.parentElement.classList.contains("palma-fluid-agenda-slot")));assert.ok(await expand.evaluate(e=>e===document.activeElement));
  await toggle.click();await detail.getByRole("button",{name:"פתיחת התיק",exact:true}).click();
  assert.equal(await p.locator('main[data-page="matter"]').count(),1);assert.equal(await p.locator("#main").getAttribute("data-attention-mode"),"inspect");assert.equal(await detail.count(),0);
  assert.equal(await p.locator(".matter-context").evaluate(e=>getComputedStyle(e).boxShadow),"none");
  await go("inbox");assert.equal(await p.locator(".palma-fluid-today").count(),0);
  assert.ok(await p.locator(".palma-work-list").isVisible());assert.equal(await p.locator(".palma-work-list").getAttribute("data-section-kind"),"list");assert.ok(await p.locator(".palma-work-list").evaluate(e=>document.getElementById(e.getAttribute("aria-labelledby"))?.textContent==="תיבת קליטה"));
  await go("tools");await p.locator('[data-tool="docs"] button').click();
  const versions=p.locator(".palma-document-list [data-version-id]");
  assert.ok(await versions.count()>=2);
  await versions.nth(0).locator("input").check();assert.equal(await versions.nth(0).getAttribute("data-selection"),"source");
  assert.equal(await versions.nth(0).locator(".palma-selection-order").innerText(),"מקור");
  assert.equal(await p.locator("#compare-selected").isDisabled(),true);
  await versions.nth(1).locator("input").check();assert.equal(await versions.nth(1).getAttribute("data-selection"),"target");
  assert.equal(await versions.nth(1).locator(".palma-selection-order").innerText(),"להשוואה");
  assert.equal(await p.locator("#compare-selected").isEnabled(),true);
  if(evidence)await p.screenshot({path:evidence+"/surface-doc-selection-"+width+"-"+scheme+".png",fullPage:true,animations:"disabled"});
  await versions.nth(0).locator("input").uncheck();assert.equal(await versions.nth(1).getAttribute("data-selection"),"source");assert.equal(await versions.nth(0).locator(".palma-selection-order").count(),0);assert.equal(await p.locator("#compare-selected").isDisabled(),true);
  await versions.nth(1).locator("input").uncheck();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await go("tools");await p.locator('[data-tool="tasks"] button').click();assert.ok((await p.locator(".palma-section-label").innerText()).includes("פתוחות"));assert.ok(await p.locator("#content section[data-section-kind]").evaluateAll(es=>es.every(e=>document.getElementById(e.getAttribute("aria-labelledby"))?.tagName==="H2")));

  for(const route of ["matters","people","tools"]){await go(route);assert.ok(await p.locator(".palma-page-heading").isVisible());}
  // Shared route geometry on actual screens, not a static token assertion.
  const dims=[];
  for(const r of ["today","inbox","matters","people","tools"]){
   await go(r);const h=p.locator("#content .palma-page-heading").first();
   dims.push(await h.evaluate(e=>({min:getComputedStyle(e).minBlockSize,top:e.getBoundingClientRect().top,height:e.getBoundingClientRect().height,margin:getComputedStyle(e).marginBlockEnd})));
   assert.equal(await p.locator("#main").getAttribute("data-surface"),"standard");
   if(evidence)await p.screenshot({path:evidence+"/surface-"+r+"-"+width+"-"+scheme+".png",fullPage:true,animations:"disabled"});
  }
  assert.ok(dims.every(x=>x.min===dims[0].min&&x.margin===dims[0].margin&&Math.abs(x.top-dims[0].top)<2),"shared heading anchor, minimum and rhythm");
    const tiles=await p.locator(".palma-template-tile").evaluateAll(es=>es.map(e=>({tool:e.dataset.tool??"welcome",h:e.getBoundingClientRect().height,top:e.getBoundingClientRect().top,min:getComputedStyle(e).minBlockSize})));
  assert.equal(tiles.length,10);assert.ok(tiles.every(x=>x.h>=144&&parseFloat(x.min)>=144),`Tile geometry at ${width}: ${JSON.stringify(tiles)}`);for(const a of tiles)for(const b of tiles)if(Math.abs(a.top-b.top)<1)assert.ok(Math.abs(a.h-b.h)<1);
  await p.locator('[data-tool="finance"] button').click();assert.equal(await p.locator("#main").getAttribute("data-surface"),"standard");if(evidence)await p.screenshot({path:evidence+"/surface-finance-"+width+"-"+scheme+".png",fullPage:true,animations:"disabled"});
  const labels=await p.locator(".pf-metric .palma-semantic-label").evaluateAll(es=>es.map(e=>({role:e.dataset.role,text:e.textContent,icon:!!e.querySelector('svg[aria-hidden=true]')})));
  assert.deepEqual(labels.map(x=>x.role),["inflow","neutral","review","outflow"]);assert.ok(labels.every(x=>x.text&&x.icon));assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.locator('[data-finance-tab="income"]').click();
  const invoice=p.locator(".pf-row").filter({has:p.getByRole("heading",{name:"חשבונית מס",exact:true})}).getByRole("button",{name:"פתיחת טיוטה: חשבונית מס",exact:true});
  await invoice.click();const action=p.locator(".palma-action-dialog[open]"),amount=action.getByLabel("סכום דוגמה (₪)");
  await amount.fill("42.50");const compact=await action.boundingBox();
  assert.ok(compact.x>=-1&&compact.y>=-1&&compact.x+compact.width<=width+1&&compact.y+compact.height<=901,`Working bounds ${width}: ${JSON.stringify(compact)}`);
  assert.equal(await action.getAttribute("data-entry-anchor"),"measured");
  assert.equal(await action.getAttribute("data-attention-mode"),"execute");
  if(width>700)assert.ok(Math.abs(compact.height-876)<2,`Execute must retain viewport height at ${width}: ${compact.height}`);
  const dockBounds=await action.locator(".palma-action-dock").boundingBox();assert.ok(Math.abs(dockBounds.y+dockBounds.height-(compact.y+compact.height))<3,"dock stays at lower edge");
  assert.ok(await action.locator(".palma-action-dock").getByRole("button",{name:"סקירת טיוטה"}).isVisible());
  if(evidence)await p.screenshot({path:evidence+"/sse05-finance-working-"+width+"-"+scheme+".png",animations:"disabled"});
  if(width<=700){
   // This shrinks the layout viewport as a reproducible keyboard-height proxy;
   // real Android/iOS IME behavior still requires physical-device acceptance.
   await amount.focus();
   await p.setViewportSize({width,height:360});
   await poll(async()=>await action.getAttribute("data-short-viewport")==="true");
   const primary=action.getByRole("button",{name:"סקירת טיוטה"});
   const bounds=await primary.boundingBox();assert.ok(bounds&&bounds.y>=0&&bounds.y+bounds.height<=361,"primary remains above keyboard-height boundary");
   assert.ok(await primary.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),"primary remains hit-testable");
   assert.equal(await amount.inputValue(),"42.50");
   await amount.press("Enter");await action.getByRole("button",{name:"חזרה לעריכה"}).click();assert.equal(await amount.inputValue(),"42.50");
   await p.setViewportSize({width,height:900});await poll(async()=>await action.getAttribute("data-short-viewport")==="false");
  }
  await action.getByRole("button",{name:"הרחבת משטח"}).click();const expanded=await action.boundingBox();
  assert.ok(width<=700?expanded.height>compact.height:expanded.width>compact.width&&Math.abs(expanded.height-compact.height)<2);assert.ok(expanded.x>=-1&&expanded.y>=-1&&expanded.x+expanded.width<=width+1&&expanded.y+expanded.height<=901,`Expanded bounds ${width}: ${JSON.stringify(expanded)}`);assert.equal(await amount.inputValue(),"42.50");
  if(evidence)await p.screenshot({path:evidence+"/sse05-finance-expanded-"+width+"-"+scheme+".png",animations:"disabled"});
  await action.evaluate(e=>e.close());await poll(async()=>await p.locator(".palma-action-dialog .palma-action-content").locator("input").count()===0);assert.equal(await p.locator(".palma-action-dialog .palma-action-dock button").count(),0);
  await invoice.click();assert.equal(await amount.inputValue(),"42.50");await p.keyboard.press("Escape");assert.ok(await invoice.evaluate(e=>e===document.activeElement));
  await go("tools");await p.locator('[data-tool="time"] button').click();assert.equal(await p.locator("#main").getAttribute("data-surface"),"work");if(evidence)await p.screenshot({path:evidence+"/surface-time-"+width+"-"+scheme+".png",fullPage:true,animations:"disabled"});
  assert.deepEqual(await p.locator(".row-item .palma-semantic").evaluateAll(es=>es.map(e=>e.dataset.role)),["appointment","deadline","factual","authority"]);await p.locator(".palma-time-picker select").first().selectOption("binding_deadline");assert.equal(await p.locator(".time-purpose-marker .palma-semantic").getAttribute("data-role"),"deadline");
  await go("tools");if(evidence)await p.screenshot({path:evidence+"/tools-"+width+"-"+scheme+".png",fullPage:true,animations:"disabled"});await p.locator('[data-tool="sheilta"] button').click();assert.ok(await p.locator(".sheilta .palma-page-heading").isVisible());assert.equal(await p.locator("#main").getAttribute("data-surface"),"work");if(evidence)await p.screenshot({path:evidence+"/surface-sheilta-"+width+"-"+scheme+".png",fullPage:true,animations:"disabled"});
  await p.locator("#attention-messages").click();assert.equal(await p.locator("#attention-dialog").getAttribute("data-surface-family"),"attention");assert.equal(await p.locator("#attention-dialog").getAttribute("data-attention-mode"),"inspect");assert.ok(await p.locator("#attention-dialog .palma-attention-read-state.palma-semantic").count()>0);await p.keyboard.press("Escape");
  await p.emulateMedia({forcedColors:"active"});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);await p.close();
 }
 // Motion-enabled regression: one DOM surface, reversible local transition and no stale disclosure.
 const p=await browser.newPage({viewport:{width:390,height:900},colorScheme:"light",reducedMotion:"no-preference"});
 const errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto("http://127.0.0.1:4173/");await p.locator('html[data-boot="ready"]').waitFor();
 const focus=p.locator(".palma-fluid-focus"),toggle=focus.locator("#fluid-focus-toggle"),detail=focus.locator("#fluid-focus-context");
 const closed=(await focus.boundingBox()).height;
 await toggle.click();assert.equal(await toggle.getAttribute("aria-expanded"),"true");
 await poll(()=>detail.evaluate(e=>e.getAnimations().some(a=>a.playState==="running")));
 await toggle.click();assert.equal(await toggle.getAttribute("aria-expanded"),"false");assert.ok(await detail.evaluate(e=>e.inert));
 await poll(()=>detail.evaluate(e=>e.getAnimations().length===0));
 assert.ok(Math.abs((await focus.boundingBox()).height-closed)<2);
 await toggle.click();await p.emulateMedia({reducedMotion:"reduce"});
 await poll(()=>detail.evaluate(e=>e.getAnimations().length===0));
 assert.ok((await focus.boundingBox()).height>closed+35);assert.equal(await detail.evaluate(e=>e.inert),false);
 await p.locator('#mobile-nav [data-page="inbox"]').click();assert.equal(await detail.count(),0);
 assert.deepEqual(errors,[]);await p.close();
 // Shared route score, physical drag and restoration; actual pointer events, no cloned views.
 const journey=await browser.newPage({viewport:{width:1440,height:900},colorScheme:"dark",reducedMotion:"no-preference"});
 const journeyErrors=[];journey.on("pageerror",e=>journeyErrors.push(e.message));
 await journey.goto("http://127.0.0.1:4173/");await journey.locator('html[data-boot="ready"]').waitFor();
 const route=(id)=>journey.locator('#desktop-nav [data-page="'+id+'"]');
 const motionState=()=>journey.locator("#content").evaluate(e=>e.getAnimations({subtree:true}).map(a=>({delay:a.effect.getTiming().delay,duration:a.effect.getTiming().duration})));
 await route("matters").evaluate(e=>e.click());
 assert.equal(await journey.locator("#main").getAttribute("data-page"),"matters");
 await poll(async()=>{const a=await motionState();return a.some(x=>x.delay===24)&&a.some(x=>x.delay===0);});
 assert.ok(await journey.locator("#desktop-nav .palma-glide-marker").evaluate(e=>e.getAnimations().length>0));
 await route("today").evaluate(e=>e.click());assert.equal(await journey.locator("#main").getAttribute("data-page"),"today");
 await poll(async()=>!(await motionState()).length);
 const sheet=journey.locator(".palma-fluid-agenda"),sheetDialog=journey.locator("#fluid-agenda-dialog"),sheetIdentity=await sheet.elementHandle();
 const expandHandle=journey.getByRole("button",{name:"הרחבת סדר היום",exact:true});await expandHandle.scrollIntoViewIfNeeded();
 let b=await expandHandle.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
 await journey.mouse.move(x,y);await journey.mouse.down();await journey.mouse.move(x,y-48,{steps:5});
 assert.equal(await sheet.getAttribute("data-dragging"),"true");assert.equal(await sheet.getAttribute("data-detent"),"pending");
 await journey.mouse.move(x,y-100,{steps:5});assert.equal(await sheet.getAttribute("data-detent"),"armed");
 await journey.mouse.up();assert.equal(await sheetDialog.evaluate(e=>e.open),true);
 await poll(()=>sheet.evaluate(e=>!e.getAnimations().length));assert.ok(await sheetIdentity.evaluate(e=>e.parentElement.id==="fluid-agenda-dialog"));
 const grab=journey.getByRole("button",{name:"כיווץ סדר היום",exact:true});b=await grab.boundingBox();x=b.x+b.width/2;y=b.y+b.height/2;
 await journey.mouse.move(x,y);await journey.mouse.down();await journey.mouse.move(x,y+40,{steps:4});assert.equal(await sheet.getAttribute("data-detent"),"pending");
 await journey.mouse.move(x,y+6,{steps:3});await journey.mouse.up();assert.equal(await sheetDialog.evaluate(e=>e.open),true);
 await poll(()=>sheet.evaluate(e=>!e.getAnimations().length));
 b=await grab.boundingBox();x=b.x+b.width/2;y=b.y+b.height/2;
 await journey.mouse.move(x,y);await journey.mouse.down();await journey.mouse.move(x,y+110,{steps:6});assert.equal(await sheet.getAttribute("data-detent"),"armed");
 await journey.mouse.up();assert.equal(await sheetDialog.evaluate(e=>e.open),false);
 assert.ok(await sheetIdentity.evaluate(e=>e.parentElement.classList.contains("palma-fluid-agenda-slot")));assert.equal(await sheet.count(),1);
 await poll(()=>sheet.evaluate(e=>!e.getAnimations().length));
 // SSE-05c: sample the actual outline's geometry at deterministic animation
 // times, not a mockup. The live form remains at final dimensions throughout.
 await route("finance").click();
 await journey.locator('[data-finance-tab="income"]').click();
 const trigger=journey.locator(".pf-row").filter({has:journey.getByRole("heading",{name:"חשבונית מס",exact:true})}).getByRole("button",{name:"פתיחת טיוטה: חשבונית מס",exact:true});
 await trigger.scrollIntoViewIfNeeded();
 const morph=journey.locator(".palma-action-dialog[open]");
 const samples=await trigger.evaluate(e=>{
  const source=e.getBoundingClientRect();e.click();
  const d=document.querySelector(".palma-action-dialog[open]"),o=d?.querySelector(".palma-action-outline"),input=d?.querySelector("input"),a=o?.getAnimations()[0];
  if(!a||!input)return null;
  a.pause();const duration=Number(a.effect.getTiming().duration);
  const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
  const result={source:{x:source.x,y:source.y,w:source.width,h:source.height},target:rect(d),frames:[]};
  for(const fraction of [0,.5,.95]){a.currentTime=duration*fraction;result.frames.push({outline:rect(o),input:rect(input),transform:getComputedStyle(input).transform});}
  a.currentTime=duration*.5;return result;
 });
 assert.ok(samples,"motion-enabled outline must exist");
 assert.ok(Math.abs(samples.frames[0].outline.w-samples.source.w)<2,"outline begins at source");
 assert.ok(samples.frames[1].outline.w>samples.frames[0].outline.w);
 assert.ok(samples.frames[2].outline.w>samples.frames[1].outline.w);
 assert.ok(samples.frames.every(f=>f.transform==="none"&&Math.abs(f.input.w-samples.frames[0].input.w)<1&&Math.abs(f.input.h-samples.frames[0].input.h)<1));
 const evidence=process.env.PALMA_FLUID_EVIDENCE;
 if(evidence){
  for(const fraction of [0,.5,.95]){
   await morph.locator(".palma-action-outline").evaluate((node,f)=>{const a=node.getAnimations()[0];a.pause();a.currentTime=Number(a.effect.getTiming().duration)*f;},fraction);
   await journey.screenshot({path:evidence+"/sse06-outline-"+Math.round(fraction*100)+"-1440-dark.png",animations:"allow"});
  }
 }
 await morph.getByLabel("סכום דוגמה (₪)").fill("19.20");
 await morph.getByRole("button",{name:"הרחבת משטח"}).click();
 assert.equal(await morph.locator(".palma-action-outline").count(),0);assert.equal(await morph.getByLabel("סכום דוגמה (₪)").inputValue(),"19.20");
 await journey.keyboard.press("Escape");
 await trigger.click();await journey.emulateMedia({reducedMotion:"reduce"});
 await poll(async()=>await morph.locator(".palma-action-outline").count()===0);
 assert.equal(await morph.getByLabel("סכום דוגמה (₪)").inputValue(),"19.20");await journey.keyboard.press("Escape");
 await journey.emulateMedia({reducedMotion:"reduce"});await route("inbox").evaluate(e=>e.click());assert.equal((await motionState()).length,0);
 assert.deepEqual(journeyErrors,[]);await journey.close();


 // FL-5.1: destination state is immediate; continuity has no source DOM or content.
 const spatial=await browser.newPage({viewport:{width:1440,height:900},colorScheme:"dark",reducedMotion:"no-preference"});
 const spatialErrors=[];spatial.on("pageerror",e=>spatialErrors.push(e.message));
 await spatial.goto("http://127.0.0.1:4173/");await spatial.locator('html[data-boot="ready"]').waitFor();
 await spatial.locator('#desktop-nav [data-page="matters"]').click();
 await poll(()=>spatial.locator("#content").evaluate(e=>!e.getAnimations({subtree:true}).length));
 const first=spatial.locator("#content [data-continuity-key]").first(),key=await first.getAttribute("data-continuity-key");
 const opened=await first.locator("[data-continuity-focus]").evaluate(b=>{b.click();const cue=document.querySelector(".palma-continuity-cue");return {page:document.querySelector("#main").dataset.page,cue:!!cue,inert:cue?.inert,hidden:cue?.getAttribute("aria-hidden"),text:cue?.textContent,children:cue?.childElementCount};});
 assert.deepEqual(opened,{page:"matter",cue:true,inert:true,hidden:"true",text:"",children:0});
 await spatial.getByRole("button",{name:"כל התיקים",exact:true}).click();
 assert.equal(await spatial.locator("#main").getAttribute("data-page"),"matters");
 assert.equal(await spatial.evaluate(()=>document.activeElement?.closest("[data-continuity-key]")?.dataset.continuityKey),key);
 await poll(()=>spatial.locator(".palma-continuity-cue").count().then(n=>n===0));
 await spatial.locator("#query").click();await spatial.locator("#query").fill("משימות פתוחות");
 await spatial.locator("#omni-sheilta").click();
 assert.equal(await spatial.locator("#main").getAttribute("data-page"),"sheilta");
 const field=spatial.locator(".palma-chat-composer textarea");
 assert.equal(await field.inputValue(),"משימות פתוחות");assert.ok(await field.evaluate(e=>e===document.activeElement));
 await spatial.emulateMedia({reducedMotion:"reduce"});
 await spatial.locator('#desktop-nav [data-page="matters"]').click();
 await spatial.locator("#content [data-continuity-key] [data-continuity-focus]").first().click();
 assert.equal(await spatial.locator(".palma-continuity-cue").count(),0);
 await spatial.getByRole("button",{name:"כל התיקים",exact:true}).click();
 assert.equal(await spatial.evaluate(()=>document.activeElement?.closest("[data-continuity-key]")?.dataset.continuityKey),key);
 // Nested journey and conflicting draft are safe in reduced-motion mode as well.
 await spatial.locator("#content [data-continuity-key] [data-continuity-focus]").first().click();
 await spatial.getByRole("button",{name:"שאילתא",exact:true}).click();
 await field.fill("טיוטה קיימת");
 const composerIdentity=await field.elementHandle();
 await spatial.getByRole("button",{name:"חיפוש פעולות",exact:true}).click();await spatial.locator("#query").fill("שאלה חדשה");
 await spatial.locator("#omni-sheilta").click();
 assert.equal(await field.inputValue(),"טיוטה קיימת");assert.equal(await spatial.locator("#query").inputValue(),"שאלה חדשה");
 assert.ok((await spatial.locator("#review").innerText()).includes("כבר קיימת טיוטה"));
 await field.fill("");await spatial.getByRole("button",{name:"חיפוש פעולות",exact:true}).click();assert.equal(await spatial.locator("#query").inputValue(),"שאלה חדשה");await spatial.locator("#omni-sheilta").click();
 assert.equal(await field.inputValue(),"שאלה חדשה");assert.ok(await composerIdentity.evaluate(e=>e.isConnected));
 await spatial.getByRole("button",{name:"חזרה לתיק",exact:true}).click();
 assert.equal(await spatial.evaluate(()=>document.activeElement?.dataset.continuityKey),"matter-sheilta");
 await spatial.getByRole("button",{name:"מדידת עבודה בתיק",exact:true}).click();
 await spatial.getByRole("button",{name:"חזרה לפאלמה",exact:true}).click();
 assert.equal(await spatial.locator("#main").getAttribute("data-page"),"matter");
 assert.equal(await spatial.evaluate(()=>document.activeElement?.dataset.continuityKey),"matter-time");
 await spatial.getByRole("button",{name:"כל התיקים",exact:true}).click();
 assert.equal(await spatial.evaluate(()=>document.activeElement?.closest("[data-continuity-key]")?.dataset.continuityKey),key);
 await spatial.emulateMedia({reducedMotion:"no-preference"});
 await poll(()=>spatial.locator("#content").evaluate(e=>!e.getAnimations({subtree:true}).length));
 const geometry=await spatial.locator("#content [data-continuity-key] [data-continuity-focus]").first().evaluate(b=>{b.click();const a=document.querySelector(".palma-continuity-cue")?.getAnimations()[0];return a?.effect.getKeyframes().map(k=>({width:k.width,transform:k.transform,opacity:k.opacity}));});
 assert.ok(geometry?.length===3&&geometry.every(k=>k.transform===undefined));assert.notEqual(geometry[0].width,geometry[1].width);
 await spatial.evaluate(()=>{window.__palmaTestResizeObserved=false;window.addEventListener("resize",()=>{window.__palmaTestResizeObserved=true;},{once:true});});
 await spatial.setViewportSize({width:390,height:844});await poll(()=>spatial.evaluate(()=>window.__palmaTestResizeObserved===true));assert.equal(await spatial.locator(".palma-continuity-cue").count(),0,"continuity must cancel when resize event is delivered");
 assert.ok(await spatial.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual(spatialErrors,[]);await spatial.close();

 // Descriptive timing evidence, not a physical-device performance gate.
 // Do not pause or seek animations in this separate real-time sampling pass.
 const performanceEvidence=[];
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900},colorScheme:"dark",reducedMotion:"no-preference"});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:4173/");await page.locator('html[data-boot="ready"]').waitFor();
  if(width<700){await page.locator('#mobile-nav [data-page="tools"]').click();await page.locator('[data-tool="finance"] button').click();}
  else await page.locator('#desktop-nav [data-page="finance"]').click();
  await page.locator('[data-finance-tab="income"]').click();
  const button=page.locator(".pf-row").filter({has:page.getByRole("heading",{name:"חשבונית מס",exact:true})}).getByRole("button",{name:"פתיחת טיוטה: חשבונית מס",exact:true});
  await button.scrollIntoViewIfNeeded();
  await poll(()=>page.locator("#content").evaluate(e=>e.getAnimations({subtree:true}).length===0));
  const sample=await button.evaluate(trigger=>new Promise(resolve=>{
   const start=performance.now();trigger.click();
   const dialog=document.querySelector(".palma-action-dialog[open]"),ready=!!dialog?.querySelector("input");
   const syncMs=performance.now()-start;const frames=[];let first=null,prev=null;
   function frame(t){if(first===null)first=performance.now()-start;if(prev!==null)frames.push(t-prev);prev=t;
    if(performance.now()-start<420)requestAnimationFrame(frame);else resolve({ready,syncMs,firstFrameMs:first,frameIntervalsMs:frames,remainingOutlines:dialog?.querySelectorAll(".palma-action-outline").length??0});
   }requestAnimationFrame(frame);
  }));
  assert.equal(sample.ready,true);assert.ok(sample.frameIntervalsMs.length>0);assert.equal(sample.remainingOutlines,0);
  const sorted=[...sample.frameIntervalsMs].sort((a,b)=>a-b),percentile=q=>sorted[Math.min(sorted.length-1,Math.ceil(sorted.length*q)-1)];
  performanceEvidence.push({width,height:900,environment:"headless Chromium; programmatic click; not INP or device FPS",...sample,medianIntervalMs:percentile(.5),p95IntervalMs:percentile(.95),intervalsOver33ms:sorted.filter(x=>x>33.4).length});
  await page.keyboard.press("Escape");assert.deepEqual(errors,[]);await page.close();
 }
 console.log("SSE-06a timing evidence",JSON.stringify(performanceEvidence));
 if(process.env.PALMA_FLUID_EVIDENCE)await writeFile(process.env.PALMA_FLUID_EVIDENCE+"/sse06-timing.json",JSON.stringify(performanceEvidence,null,2));
 // FL resilience: real state and keyboard controls survive a throwing motion API.
 const fallback=await browser.newPage({viewport:{width:1440,height:900},colorScheme:"dark",reducedMotion:"no-preference"});
 const fallbackErrors=[];fallback.on("pageerror",e=>fallbackErrors.push(e.message));
 await fallback.goto("http://127.0.0.1:4173/");await fallback.locator('html[data-boot="ready"]').waitFor();
 await fallback.evaluate(()=>{Element.prototype.animate=function(){throw new Error("Deliberately unavailable visual engine");};});
 const goFallback=id=>fallback.locator('#desktop-nav [data-page="'+id+'"]').click();
 await goFallback("finance");const fin=fallback.locator(".pf-preview"),tab=fin.locator('[data-finance-tab="income"]'),identity=await tab.elementHandle();
 await tab.click();assert.equal(await fin.getAttribute("data-finance-page"),"income");
 assert.ok(await identity.evaluate(e=>e.isConnected&&e.getAttribute("aria-current")==="page"));
 await fin.locator('[data-finance-tab="expenses"]').click();await fin.getByRole("heading",{name:"קליטת הוצאה",exact:true}).waitFor();
 await fin.locator('[data-finance-tab="overview"]').click();assert.deepEqual(await fin.locator(".pf-value").allTextContents(),["—","—","—","—"]);
 await goFallback("time");const cal=fallback.locator(".palma-time-picker"),date=cal.locator('input[type="date"]');
 assert.equal(await cal.getAttribute("data-surface-family"),"calendar");assert.equal(await fallback.locator("#desktop-nav").getAttribute("data-surface-family"),"navigation");
 const initial=await date.inputValue();
 await cal.getByRole("button",{name:"חודש הבא"}).click();assert.equal(await date.inputValue(),initial);
 await cal.getByRole("button",{name:"חודש קודם"}).click();assert.equal(await date.inputValue(),initial);
 await cal.locator("select").first().selectOption("binding_deadline");await date.fill("2027-01-15");await date.dispatchEvent("change");
 assert.equal(await cal.locator('[data-date="2027-01-15"]').getAttribute("aria-pressed"),"true");
 assert.equal(await cal.getByRole("button",{name:"הצגת טיוטה בלבד"}).isEnabled(),true);
 await goFallback("tools");await fallback.locator('[data-tool="sheilta"] button').click();
 const chat=fallback.locator(".palma-sheilta-chat"),input=chat.getByRole("textbox",{name:"שאלה לשאילתא"});
 await input.fill("משימות פתוחות");await chat.getByRole("button",{name:"שליחה לשאילתא"}).click();const prior=await chat.locator(".palma-chat-answer").first().elementHandle();
 await input.fill("הצג מסמכים");await chat.getByRole("button",{name:"שליחה לשאילתא"}).click();assert.equal(await chat.locator(".palma-chat-answer").count(),2);assert.ok(await prior.evaluate(e=>e.isConnected));
 assert.equal(await input.inputValue(),"");assert.deepEqual(fallbackErrors,[]);await fallback.close();
}finally{await browser.close();}
