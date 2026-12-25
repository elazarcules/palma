import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
try{
 for(const width of [320,390,1440]){
  const p=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto("http://127.0.0.1:4173/");await p.locator('html[data-boot="ready"]').waitFor();
  const bar=p.locator("#palma-announcement");assert.equal(await bar.count(),1);assert.equal(await p.locator("#demo-status").count(),0);
  assert.ok((await bar.boundingBox()).y>=0);assert.ok((await bar.boundingBox()).height<=96,"preview announcement remains compact");await p.waitForTimeout(250);assert.ok((await bar.boundingBox()).height<=96,"no ResizeObserver growth");assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await bar.getByRole("link",{name:"לאתר פאלמה"}).click();await p.waitForURL("**/marketing/");assert.ok(await p.locator(".web-brand .palma-primary-logo").evaluate(e=>getComputedStyle(e).maskImage.includes("palma-logo-primary-he-color.svg")));
  assert.equal(await p.locator("h1").innerText(),"המשרד שלך. בדרך שלך.");assert.equal(await p.locator("[data-hero]").getAttribute("data-autoplay"),"false");
  await p.locator("[data-next]").click();assert.ok(await p.locator(".story-track").evaluate(e=>e.scrollLeft>0));
  assert.equal(await p.locator("[data-toggle]").isDisabled(),true);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.getByRole("link",{name:"English",exact:true}).click();assert.equal(await p.locator("html").getAttribute("lang"),"en");assert.ok(await p.locator(".web-brand .palma-primary-logo").evaluate(e=>getComputedStyle(e).maskImage.includes("palma-logo-primary-en-color.svg")));assert.equal(await p.locator("h1").innerText(),"Your practice. Your way.");
  await p.getByRole("link",{name:"Knowledge",exact:true}).first().click();await p.getByRole("link",{name:"Four dimensions of legal time",exact:true}).click();assert.equal(await p.locator("h1").innerText(),"Four dimensions of legal time");
  await p.getByRole("link",{name:"Explore Palma",exact:true}).first().click();await p.locator('html[data-boot="ready"]').waitFor();assert.equal(await p.locator("#palma-announcement").count(),1);assert.deepEqual(errors,[]);await p.close();
 }
 const nojs=await browser.newPage({javaScriptEnabled:false});await nojs.goto("http://127.0.0.1:4173/marketing/");assert.equal(await nojs.locator("h1").innerText(),"המשרד שלך. בדרך שלך.");assert.equal(await nojs.locator(".story").count(),3);assert.equal(await nojs.locator(".story-controls").isVisible(),false);await nojs.close();
}finally{await browser.close();}
