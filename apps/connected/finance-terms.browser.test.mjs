// Browser fixture for UI lifecycle, not actual server authorization.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:320,height:740},reducedMotion:"reduce"}),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/finance-fixture",r=>r.fulfill({contentType:"text/html",body:'<!doctype html><html lang="he" dir="rtl"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><div id="host"></div></html>'}));
 await page.route("**/finance-terms.mjs",async r=>r.fulfill({contentType:"text/javascript",body:await readFile("apps/connected/finance-terms.mjs","utf8")}));
 await page.goto("http://127.0.0.1:4173/finance-fixture");
 await page.evaluate(async()=>{
  const {mountFinanceTerms}=await import("/finance-terms.mjs");
  window.calls=[];window.records=[];window.versions=[];window.openedMatter=null;
  let failOnce=true;
  window.dispose=mountFinanceTerms(document.querySelector("#host"),{workspace:"workspace-test",current:()=>true,onOpenMatter:id=>window.openedMatter=id,api:async(path,p)=>{
   if(path==="/api/finance-entities")return [{id:"entity-a",label:"ישות א",permission:"edit"},{id:"entity-b",label:"ישות ב",permission:"read"}];
   if(path==="/api/finance-term-receipts")return [];
   if(path==="/api/finance-review-queue")return p.entity==="entity-a"?[{agreement:"agreement-a",matter:"matter-a",matter_title:"תיק סינתטי לסקירה",template_title:"הסכם סינתטי",version:2,submitted_at:"2026-12-27T18:00:00Z"}]:[];
   if(path==="/api/finance-terms")return p.entity==="entity-a"?window.records:[];
   if(path==="/api/finance-history")return window.versions;
   if(path==="/api/finance-save"){
    window.calls.push(structuredClone(p));if(p.entity!=="entity-a")throw Error("scope");
    if(failOnce){failOnce=false;throw Error("lost acknowledgement");}
    const version=p.expected+1;
    window.records=[{id:"object-a",kind:p.kind,title:p.title,version}];
    window.versions.unshift({version,title:p.title,effective_from:p.from,effective_until:p.until,terms:p.terms});
    return {status:"saved",state:"draft",postable:false,version};
   }throw Error("unexpected");
  }});
 });
 const root=page.locator("#host");
 await root.getByText("מחירונים ותבניות שכר טרחה",{exact:true}).click();
 await root.getByLabel("ישות מנפיקה").selectOption("entity-b");
 await root.getByText("אין טיוטות שמורות.",{exact:true}).waitFor();
 assert.equal(await root.getByRole("button",{name:"מחירון חדש",exact:true}).count(),0);
 await root.getByLabel("ישות מנפיקה").selectOption("entity-a");
 await root.getByText("הסכמים הממתינים לסקירה שלי",{exact:true}).click();
 await root.getByRole("button",{name:"פתיחת תיק: תיק סינתטי לסקירה",exact:true}).click();
 assert.equal(await page.evaluate(()=>window.openedMatter),"matter-a");
 await root.getByRole("button",{name:"מחירון חדש",exact:true}).click();
 await root.getByLabel("שם טיוטה").fill("מחירון סינתטי");
 await root.getByLabel("תחולה מוצעת",{exact:true}).fill("2027-01-01");
 await root.getByLabel("תעריף לשעה (₪)").fill("600");
 await root.getByRole("button",{name:"שמירת גרסת טיוטה"}).click();
 await root.getByRole("button",{name:"בדיקת אותה שמירה מחדש"}).click();
 await root.getByText("גרסת טיוטה נשמרה. לא בוצע חיוב.",{exact:true}).waitFor();
 const calls=await page.evaluate(()=>window.calls);assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);assert.equal(calls[0].terms.items[0].rate,60000);
 await root.getByRole("button",{name:"גרסאות: מחירון סינתטי",exact:true}).click();
 await root.getByRole("button",{name:"יצירת גרסה חדשה",exact:true}).click();
 await root.getByLabel("תעריף לשעה (₪)").fill("650");
 await root.getByRole("button",{name:"שמירת גרסת טיוטה"}).click();
 await root.getByText("גרסת טיוטה נשמרה. לא בוצע חיוב.",{exact:true}).waitFor();
 await root.getByRole("button",{name:"גרסאות: מחירון סינתטי",exact:true}).click();
 await root.getByText("גרסה 1 · מחירון סינתטי · 2027-01-01",{exact:true}).click();
 await root.getByText(/600\.00 ₪\/שעה/).waitFor();
 assert.equal(await page.evaluate(()=>window.versions[0].terms.items[0].rate),65000);
 await root.getByLabel("ישות מנפיקה").selectOption("entity-b");
 await root.getByText("אין טיוטות שמורות.",{exact:true}).waitFor();
 assert.equal(await root.getByText("מחירון סינתטי",{exact:true}).count(),0);
 assert.equal(await root.getByText("הסכם סינתטי",{exact:true}).count(),0);
 await root.getByText("הסכמים הממתינים לסקירה שלי",{exact:true}).click();
 await root.getByText("אין הסכמים זמינים לסקירה עצמאית.",{exact:true}).waitFor();
 await page.evaluate(()=>window.dispose());assert.equal(await root.locator("details").count(),0);assert.deepEqual(errors,[]);
 console.log("Connected terms: explicit scope, reader, exact retry, immutable history and disposal");
}finally{await browser.close();}
