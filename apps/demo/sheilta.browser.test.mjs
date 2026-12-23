import assert from "node:assert/strict";import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
try{for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
 const page=await browser.newPage({viewport,reducedMotion:"reduce"}),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("http://127.0.0.1:4173/");await page.locator('html[data-boot="ready"]').waitFor();
 const nav=viewport.width<760?"#mobile-nav":"#desktop-nav";
 await page.locator(nav+' [data-page="tools"]').click();
 await page.locator(".row-item").filter({hasText:"שאילתא · תצוגת דוגמה"}).getByRole("button",{name:"פתיחה"}).click();
 const r=page.locator(".sheilta");await r.getByRole("heading",{name:"שאילתא",exact:true}).waitFor();
 await r.getByRole("button",{name:/בדיקת שינוי בין גרסאות/}).first().click();
 await r.getByRole("button",{name:"פתיחת תוצר דמה"}).click();
 await r.getByRole("textbox",{name:"טיוטת עבודה"}).fill("עריכה ידנית לבדיקה");
 await r.getByRole("button",{name:"שמירת עריכה מקומית"}).click();
 assert.ok(await r.getByRole("button",{name:"קבלת שינוי"}).isDisabled());
 await r.getByRole("button",{name:"דחיית שינוי"}).click();
 await r.getByRole("button",{name:"עבודה חדשה"}).click();assert.ok(await r.getByRole("heading",{name:"עבודות אחרונות"}).isVisible());
 await page.locator("#workspace").click();await page.locator("#workspace-dialog [data-workspace=firm]").click();
 await page.locator(nav+' [data-page="tools"]').click();await page.locator(".row-item").filter({hasText:"שאילתא · תצוגת דוגמה"}).getByRole("button",{name:"פתיחה"}).click();
 assert.equal(await r.getByRole("heading",{name:"עבודות אחרונות"}).count(),0);
 assert.equal(await r.getByText("עריכה ידנית לבדיקה",{exact:true}).count(),0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);await page.close();
}}finally{await browser.close();}
