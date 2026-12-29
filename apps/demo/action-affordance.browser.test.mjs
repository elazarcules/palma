import {SYMBOL_PATHS} from "../../packages/design-system/symbols.mjs";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {ROUTE_COVERAGE} from "../../packages/design-system/coverage.mjs";
import {createModel} from "./model.mjs";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch();
try{
 for(const [width,scheme] of [320,390,768,1024,1280,1440].flatMap(width=>["light","dark"].map(scheme=>[width,scheme]))){
  const p=await browser.newPage({viewport:{width,height:900},colorScheme:scheme,reducedMotion:"reduce"}),errors=[],visited=[];
  p.on("pageerror",e=>errors.push(e.message));
  const origin="http://127.0.0.1:4173/";
  await p.goto(origin);await p.locator('html[data-boot="ready"]').waitFor();
  const audit=async route=>{
   assert.equal(await p.locator("#main").getAttribute("data-page"),route);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),route+" "+width+" "+scheme+" horizontal overflow");
   const heading=p.locator("#content .palma-page-heading").first();
   const typography=await p.locator("#content .palma-page-heading h1").evaluateAll((nodes,route)=>nodes.map(n=>{
    const probe=document.createElement("span");probe.style.fontSize=route==="today"?"var(--palma-type-today)":"var(--palma-type-screen)";n.append(probe);
    const expected=getComputedStyle(probe).fontSize;probe.remove();const actual=getComputedStyle(n);
    return {expected,actual:actual.fontSize,weight:actual.fontWeight};
   }),route);
   assert.ok(typography.every(x=>x.expected===x.actual&&x.weight==="650"),JSON.stringify(typography));
   if(["inbox","tasks","people","tools","worktime"].includes(route)){
    assert.equal(await heading.locator("h1").count(),1);
    assert.equal(await heading.locator(":scope > p").count(),0,route+" redundant subtitle");
   }
   if(route==="docs")assert.match(await heading.innerText(),/גרסת המקור.*הגרסה החדשה/);
   if(route==="time")assert.match(await heading.innerText(),/אינו מחשב מועדים משפטיים מחייבים/);
   if(route==="create")assert.match(await heading.innerText(),/נתוני דמה בלבד/);
   if(route==="comparison")assert.match(await heading.innerText(),/סעיפי דמה בלבד.*ללא מנוע ההשוואה שבשרת/);

   if(route==="settings"){
    const rows=p.locator(".display-settings .display-row");
    assert.ok(await rows.count()>0);
    const styles=await rows.evaluateAll(nodes=>nodes.map(n=>{const s=getComputedStyle(n);return {left:s.borderLeftWidth,right:s.borderRightWidth,top:s.borderTopWidth,shadow:s.boxShadow,background:s.backgroundColor,height:n.getBoundingClientRect().height};}));
    assert.ok(styles.every(s=>s.left==="0px"&&s.right==="0px"&&s.top==="0px"&&s.shadow==="none"&&s.background==="rgba(0, 0, 0, 0)"&&s.height>=64),JSON.stringify(styles));
    assert.equal(await p.getByLabel("ערכת נושא",{exact:true}).count(),1);
   }
   if(route==="today"){
    const toggle=p.locator("#fluid-focus-toggle");
    const style=await toggle.evaluate(n=>{const s=getComputedStyle(n);return {border:s.borderTopWidth,color:s.borderTopColor,style:s.borderTopStyle,height:n.getBoundingClientRect().height};});
    assert.equal(style.border,"1px");assert.notEqual(style.color,"rgba(0, 0, 0, 0)");assert.equal(style.style,"solid");assert.ok(style.height>=48);
   }
   if(route==="tools")assert.equal(await p.locator('[data-tool="sheilta"] .palma-living-icon path').getAttribute("d"),SYMBOL_PATHS.sheilta);
   if(route==="sheilta"){
    assert.equal(await heading.locator("svg path").getAttribute("d"),SYMBOL_PATHS.sheilta);
    assert.equal(await p.locator("#omni-toggle svg path").getAttribute("d"),SYMBOL_PATHS.sheilta);
   }
   if(route==="matters"){
    const rows=p.locator(".palma-matter-card > .row-item");
    assert.ok(await rows.count()>0);
    assert.ok(await rows.evaluateAll(nodes=>nodes.every(n=>{const s=getComputedStyle(n);return parseFloat(s.paddingBlockStart)<=8&&parseFloat(s.paddingBlockEnd)<=8&&n.getBoundingClientRect().height>=64;})));
    const opens=rows.locator(".palma-row-action");
    assert.equal(await opens.count(),await rows.count());
    assert.ok(await opens.evaluateAll(nodes=>nodes.every(n=>{const s=getComputedStyle(n);return n.matches("button")&&n.getAttribute("aria-label").startsWith("פתיחה:")&&s.borderTopWidth==="0px"&&!s.textDecorationLine.includes("underline")&&n.getBoundingClientRect().height>=64&&n.querySelector(".palma-row-title")&&n.querySelector(".palma-row-open-cue svg")&&!n.querySelector("button,a[href]");})));
    assert.equal(await rows.locator(".palma-inline-card-actions button[aria-expanded]").count(),await rows.count());
    assert.ok(await rows.evaluateAll(nodes=>nodes.every(n=>{const card=getComputedStyle(n.parentElement),details=getComputedStyle(n.querySelector(".palma-inline-card-actions button"));return card.borderTopWidth==="1px"&&card.borderTopStyle==="solid"&&details.borderTopWidth==="1px"&&!details.textDecorationLine.includes("underline");})));
   }
   assert.equal(await p.locator("#omni-sheilta svg path").getAttribute("d"),SYMBOL_PATHS.sheilta);
   const violations=await p.locator("#content").evaluate(host=>{
    const result=[];
    for(const n of host.querySelectorAll(".pill:not(:is(button,a,[role=button],[role=link],[role=checkbox],[role=option],[role=tab]))")){
     const s=getComputedStyle(n);if(parseFloat(s.borderTopWidth)>0||s.cursor==="pointer")result.push("tag "+n.textContent);
    }
    for(const n of host.querySelectorAll("button.quiet")){
     if(n.disabled||!n.getClientRects().length||!n.textContent.trim()||n.closest(".palma-time-dial")||n.matches(".nav-button,.palma-fluid-agenda-grab,.palma-icon-button,[aria-pressed],[data-action-kind]"))continue;
     const s=getComputedStyle(n),border=parseFloat(s.borderTopWidth)>0&&s.borderTopColor!=="rgba(0, 0, 0, 0)"&&s.borderTopStyle!=="none";
     if(s.textDecorationLine.includes("underline")||!border)result.push("action "+n.textContent);
    }
    return result;
   });assert.deepEqual(violations,[],route+" "+width);
   if(width<700){const band=await p.locator(".palma-dock-base").evaluate(n=>getComputedStyle(n,"::after").height);assert.equal(band,"8px");}
   else assert.equal(await p.locator("#adaptive-dock").isVisible(),false);
   visited.push(route);
  };
  // Use the existing supported synthetic route restoration contract, not internal application hooks.
  for(const route of Object.keys(ROUTE_COVERAGE).filter(x=>x!=="comparison")){
   const matter=route==="matter"?createModel().read("personal").matters[0].id:null;
   await p.evaluate(({route,matter})=>sessionStorage.setItem("palma-preview-route-v1",JSON.stringify({key:"personal",page:route,matter})),{route,matter});
   await p.reload();await p.locator('html[data-boot="ready"]').waitFor();await audit(route);
  }
  await p.evaluate(()=>sessionStorage.setItem("palma-preview-route-v1",JSON.stringify({key:"personal",page:"docs",matter:null})));
  await p.reload();await p.locator('html[data-boot="ready"]').waitFor();
  await p.locator(".palma-document-list input").nth(0).check();await p.locator(".palma-document-list input").nth(1).check();
  await p.locator("#compare-selected").click();await p.getByRole("button",{name:"אישור וביצוע"}).click();
  await p.locator('#main[data-page="comparison"]').waitFor();await audit("comparison");
  assert.deepEqual(visited.sort(),Object.keys(ROUTE_COVERAGE).sort());assert.deepEqual(errors,[]);
  console.log("Interaction grammar route coverage",width,scheme,visited.length,visited.join(","));
  await p.close();
 }
}finally{await browser.close();}
