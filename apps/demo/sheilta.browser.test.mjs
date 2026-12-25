import assert from "node:assert/strict";import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
try{for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
 const page=await browser.newPage({viewport,reducedMotion:"reduce"}),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("http://127.0.0.1:4173/");await page.locator('html[data-boot="ready"]').waitFor();
 const nav=viewport.width<760?"#mobile-nav":"#desktop-nav";
 await page.locator(nav+' [data-page="tools"]').click();
 await page.locator('[data-tool="sheilta"] button').click();
 const r=page.locator(".sheilta");await r.getByRole("heading",{name:"שאילתא",exact:true}).waitFor();
 // A compact Magic Box draft becomes a full Sheilta question, but only explicit send adds history.
 const questionBefore=r.getByRole("textbox",{name:"שאלה לשאילתא"});const originalQuestion=await questionBefore.elementHandle();
 await page.locator("#omni-toggle").click();assert.equal(await questionBefore.evaluate(e=>document.activeElement===e),true);assert.equal(await page.locator("#omni").isVisible(),false);assert.equal(await page.locator("#query").isVisible(),false);
 await r.getByRole("button",{name:"חיפוש פעולות",exact:true}).click();await page.locator("#query").fill("משימות פתוחות");
 await page.locator("#omni-sheilta").click();
 const question=r.getByRole("textbox",{name:"שאלה לשאילתא"});
 assert.equal(await question.inputValue(),"משימות פתוחות");assert.ok(await originalQuestion.evaluate(e=>e.isConnected));
 await r.getByRole("button",{name:"חיפוש פעולות",exact:true}).click();await page.locator("#query").fill("הצג מסמכים");await page.locator("#omni-sheilta").click();assert.equal(await question.inputValue(),"משימות פתוחות");assert.equal(await page.locator("#query").inputValue(),"הצג מסמכים");assert.ok(await page.locator("#omni").isVisible());await page.keyboard.press("Escape");
 assert.equal(await r.locator(".palma-chat-question").count(),0);
 await r.getByRole("button",{name:"שליחה לשאילתא",exact:true}).click();
 assert.equal(await r.locator(".palma-chat-question").count(),1);
 await r.locator(".palma-chat-history summary").click();
 assert.ok(await r.locator(".palma-chat-history-list").getByText("משימות פתוחות",{exact:true}).isVisible());
 await page.locator(nav+' [data-page="tools"]').click();
 await page.locator('[data-tool="sheilta"] button').click();
 assert.equal(await r.locator(".palma-chat-question").count(),1);

 // Chat → explicit structured draft; no auto-open, no duplicate question or transfer.
 await question.fill("הכן טיוטת חשבונית");
 await r.getByRole("button",{name:"שליחה לשאילתא",exact:true}).click();
 const action=r.locator(".palma-action-dialog"),proposal=r.locator(".palma-chat-proposal").first();
 assert.equal(await action.evaluate(e=>e.open),false);assert.equal(await r.locator(".palma-chat-question").count(),2);
 await proposal.getByRole("button",{name:"פתיחת טופס דמה"}).click();
 assert.equal(await action.getAttribute("data-surface-family"),"sheilta");assert.equal(await action.getAttribute("data-attention-mode"),"execute");
 const amount=action.getByLabel("סכום דוגמה (₪)");await amount.fill("81.23");const compactBounds=await action.boundingBox();
 await action.getByRole("button",{name:"הרחבת משטח"}).click();assert.equal(await amount.inputValue(),"81.23");const expandedBounds=await action.boundingBox();assert.ok(viewport.width<=700?expandedBounds.height>compactBounds.height:expandedBounds.width>compactBounds.width);
 await action.getByRole("button",{name:"סגירת המחשה"}).click();
 await proposal.getByRole("button",{name:"פתיחת טופס דמה"}).click();assert.equal(await amount.inputValue(),"81.23");
 await action.getByRole("button",{name:"סקירת טיוטה"}).click();assert.equal(await action.locator(".pf-draft-amount").textContent(),"81.23 ₪");
 await page.keyboard.press("Escape");assert.equal(await action.evaluate(e=>e.open),false);
 await question.fill("הכן טיוטת חשבונית");await r.getByRole("button",{name:"שליחה לשאילתא",exact:true}).click();
 await r.locator(".palma-chat-proposal").last().getByRole("button",{name:"פתיחת טופס דמה"}).click();assert.equal(await amount.inputValue(),"");
 await action.getByRole("button",{name:"סגירת המחשה"}).click();
 assert.equal(await r.locator(".sheilta-body > textarea").count(),0);
 const example=r.getByRole("button",{name:/בדיקת שינוי בין גרסאות/}).first();await example.click();assert.equal(await example.getAttribute("aria-pressed"),"true");
 await r.getByRole("button",{name:"פתיחת תוצר דמה"}).click();
 await r.getByRole("textbox",{name:"טיוטת עבודה"}).fill("עריכה ידנית לבדיקה");
 await r.getByRole("button",{name:"שמירת עריכה מקומית"}).click();
 assert.ok(await r.getByRole("button",{name:"קבלת שינוי"}).isDisabled());
 await r.getByRole("button",{name:"דחיית שינוי"}).click();
 await r.getByRole("button",{name:"עבודה חדשה"}).click();assert.ok(await r.getByRole("heading",{name:"עבודות אחרונות"}).isVisible());
 await page.locator("#workspace").click();await page.locator("#workspace-dialog [data-workspace=firm]").click();
 await page.locator(nav+' [data-page="tools"]').click();await page.locator('[data-tool="sheilta"] button').click();
 assert.equal(await r.getByRole("heading",{name:"עבודות אחרונות"}).count(),0);
 assert.equal(await r.getByText("עריכה ידנית לבדיקה",{exact:true}).count(),0);assert.equal(await r.locator(".palma-chat-question").count(),0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);await page.close();
}}finally{await browser.close();}
