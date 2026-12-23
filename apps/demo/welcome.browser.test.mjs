// Isolated public preview: no credentials, real OAuth or transport.
import assert from "node:assert/strict";import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch();
try{for(const viewport of [{width:320,height:640},{width:390,height:844},{width:1280,height:800}]){
 const p=await browser.newPage({viewport,colorScheme:"dark",reducedMotion:"reduce"}),errors=[],external=[];
 p.on("pageerror",e=>errors.push(e.message));p.on("request",r=>{if(!r.url().startsWith("http://127.0.0.1:4173/"))external.push(r.url())});
 await p.goto("http://127.0.0.1:4173/welcome.html");assert.ok(await p.locator("#entry").isVisible());assert.ok(await p.locator("#sample-email").getAttribute("readonly")!==null);
 for(const name of ["Google","Apple","Microsoft","Passkey"]){await p.locator('[data-provider="'+name+'"]').click();assert.ok(await p.locator("#step").isVisible());await p.locator("#back-entry").click();}
 await p.locator("#email-entry").click();assert.ok(await p.locator("#otp-panel").isVisible());await p.locator("#simulate").click();
 assert.equal(await p.locator("#marketing").isChecked(),false);assert.ok(await p.locator("#finish").isDisabled());await p.locator("#terms").check();assert.ok(await p.locator("#finish").isEnabled());await p.locator("#finish").click();assert.ok(await p.locator("#complete").isVisible());
 await p.locator("#restart").click();assert.equal(await p.locator("#marketing").isChecked(),false);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await p.close();
}}finally{await browser.close()}
