import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {locales} from "./content.mjs";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
const base="http://127.0.0.1:4173";
try{
 for(const width of [320,390,768,1440])for(const colorScheme of ["light","dark"]){
  const p=await browser.newPage({viewport:{width,height:900},colorScheme,reducedMotion:"reduce"});const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto(base+"/");await p.locator('html[data-boot="ready"]').waitFor();
  const bar=p.locator("#palma-announcement");assert.equal(await bar.count(),1);assert.equal(await p.locator("#demo-status").count(),0);
  assert.ok((await bar.boundingBox()).y>=0);assert.ok((await bar.boundingBox()).height<=96);
  await bar.getByRole("link",{name:"לאתר פאלמה"}).click();await p.waitForURL("**/marketing/");
  assert.equal(await p.locator("h1").innerText(),locales.he.heroTitle);
  assert.equal(await p.locator(".timeline li").count(),3);
  assert.equal(await p.locator("[data-hero]").count(),0);
  assert.ok(await p.locator(".web-brand .palma-primary-logo").evaluate(e=>getComputedStyle(e).maskImage.includes("palma-logo-primary-he-color.svg")));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"RTL overflow");
  const first=p.locator(".faq details").first();await first.locator("summary").focus();await p.keyboard.press("Enter");assert.equal(await first.getAttribute("open"),"");
  await p.getByRole("link",{name:"English",exact:true}).click();
  assert.equal(await p.locator("html").getAttribute("dir"),"ltr");
  assert.equal(await p.locator("h1").innerText(),locales.en.heroTitle);
  assert.ok(await p.locator(".web-brand .palma-primary-logo").evaluate(e=>getComputedStyle(e).maskImage.includes("palma-logo-primary-en-color.svg")));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"LTR overflow");
  await p.getByRole("link",{name:"Knowledge",exact:true}).first().click();
  await p.getByRole("link",{name:/Four dimensions of legal time/}).click();
  assert.equal(await p.locator("h1").innerText(),"Four dimensions of legal time");
  await p.getByRole("link",{name:"עברית",exact:true}).click();
  assert.equal(await p.locator("h1").innerText(),"ארבע שכבות הזמן במשרד עורכי דין");
  await p.getByRole("link",{name:locales.he.demo,exact:true}).first().click();
  await p.locator('html[data-boot="ready"]').waitFor();assert.deepEqual(errors,[]);await p.close();
 }
 const nojs=await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});
 await nojs.goto(base+"/marketing/");assert.equal(await nojs.locator("h1").innerText(),locales.he.heroTitle);
 await nojs.locator(".faq summary").first().click();assert.equal(await nojs.locator(".faq details").first().getAttribute("open"),"");
 assert.ok(await nojs.locator(".hero .cta").isVisible());await nojs.close();
 const forced=await browser.newPage({forcedColors:"active",viewport:{width:320,height:800}});
 await forced.goto(base+"/marketing/en/");assert.ok(await forced.locator(".hero .cta").isVisible());assert.ok(await forced.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await forced.close();
}finally{await browser.close();}
