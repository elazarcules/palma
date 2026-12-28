import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch();
try{
 for(const [width,height,theme] of [[390,844,"light"],[320,720,"dark"],[1440,900,"light"]]){
  const p=await browser.newPage({viewport:{width,height},colorScheme:theme,reducedMotion:"reduce"}),errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto("http://127.0.0.1:4173/sign-lab.html");
  assert.equal(await p.locator("html").getAttribute("data-theme"),theme);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.locator("#review").click();assert.match(await p.locator("#status").textContent(),/חסרה/);
  await p.locator("#add").click();assert.equal(await p.locator(".sign-mark").count(),1);
  const before=Number(await p.locator(".sign-mark rect").getAttribute("x"));
  await p.locator("[data-dx='10000']").click();assert.ok(Number(await p.locator(".sign-mark rect").getAttribute("x"))>before);
  const pos=await p.locator(".sign-mark rect").getAttribute("x");
  await p.locator("#lang").selectOption("en");assert.equal(await p.locator("html").getAttribute("dir"),"ltr");assert.equal(await p.locator(".sign-mark rect").getAttribute("x"),pos);
  await p.locator("#lang").selectOption("ar");assert.equal(await p.locator("html").getAttribute("dir"),"rtl");
  await p.locator("#lang").selectOption("he");
  await p.locator("#next").click();assert.equal(await p.locator(".sign-mark").count(),0);
  await p.locator("#recipient").selectOption({index:1});await p.locator("#add").click();
  await p.locator("#review").click();assert.match(await p.locator("#status").textContent(),/תקינה/);
  if(width===1440){
   const r=p.locator(".sign-mark rect");await r.scrollIntoViewIfNeeded();const box=await r.boundingBox(),x=Number(await r.getAttribute("x"));
   await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.mouse.move(box.x+box.width/2+20,box.y+box.height/2+10,{steps:3});await p.mouse.up();assert.ok(Number(await r.getAttribute("x"))>x);
  }
  if(process.env.PALMA_FLUID_EVIDENCE){await mkdir(process.env.PALMA_FLUID_EVIDENCE,{recursive:true});await p.screenshot({path:process.env.PALMA_FLUID_EVIDENCE+"/sign-lab-"+width+"-"+theme+".png",fullPage:true,animations:"disabled"});}
  await p.locator("#remove").click();assert.equal(await p.locator(".sign-mark").count(),0);
  await p.locator("#reset").click();assert.equal(await p.locator("#page-number").textContent(),"1 / 2");assert.equal(await p.locator(".sign-mark").count(),0);
  assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(errors,[]);await p.close();
 }
}finally{await browser.close();}
