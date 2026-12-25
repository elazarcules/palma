import assert from "node:assert/strict";import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:320,height:740},isMobile:true,hasTouch:true,colorScheme:"dark",reducedMotion:"reduce"}),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("http://127.0.0.1:4173/");await page.locator('html[data-boot="ready"]').waitFor();
 const bell=page.locator("#attention-alerts"),dm=page.locator("#attention-messages"),dlg=page.locator("#attention-dialog");
 assert.equal(await page.locator("#settings-toggle").isVisible(),false);assert.equal(await bell.locator(".palma-attention-count").innerText(),"2");assert.equal(await dm.locator(".palma-attention-count").innerText(),"1");
 assert.ok((await bell.boundingBox()).width>=48);assert.ok((await dm.boundingBox()).width>=48);assert.equal(await page.locator("#mobile-nav button").count(),5);
 await bell.click();await dlg.getByRole("heading",{name:"התראות",exact:true}).waitFor();assert.equal(await bell.locator(".palma-attention-count").innerText(),"2");
 await dlg.getByRole("button",{name:"סמן כנקרא",exact:true}).first().click();assert.equal(await bell.locator(".palma-attention-count").innerText(),"1");assert.equal(await dm.locator(".palma-attention-count").innerText(),"1");
 await page.keyboard.press("Escape");assert.equal(await dlg.isVisible(),false);assert.ok(await bell.evaluate(e=>document.activeElement===e));
 await dm.click();await dlg.getByRole("button",{name:"פתיחת שיחה",exact:true}).click();await dlg.getByText("אפשר לעבור יחד על טיוטת ההדגמה?").waitFor();assert.equal(await dm.locator(".palma-attention-count").isVisible(),false);
 await dlg.getByRole("button",{name:"סגירה",exact:true}).click();
 await page.locator("#workspace").click();await page.locator("#workspace-dialog [data-workspace=firm]").click();assert.equal(await dm.locator(".palma-attention-count").innerText(),"2");
 await page.locator("#dock-grip").click();await page.locator("#dock-shelf").getByRole("button",{name:"הגדרות",exact:true}).click();await page.locator("#privacy").click();
 assert.equal(await bell.isVisible(),false);assert.equal(await dm.isVisible(),false);assert.equal(await bell.locator(".palma-attention-count").textContent(),"");assert.equal(await dm.locator(".palma-attention-count").textContent(),"");assert.equal(await dlg.locator("#attention-content").textContent(),"");assert.equal(await page.locator("#protected-settings").isVisible(),true);
 await page.locator("#resume").click();assert.equal(await dm.locator(".palma-attention-count").innerText(),"2");
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.setViewportSize({width:1440,height:900});await page.locator("#desktop-command #query").waitFor({state:"visible"});assert.ok((await page.locator("#query").boundingBox()).width>=450);
 assert.deepEqual(errors,[]);console.log("Attention shell: channels, read state, scope, protected, settings, mobile targets and desktop query");
}finally{await browser.close();}
