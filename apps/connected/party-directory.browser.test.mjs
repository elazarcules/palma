// Synthetic standalone directory journey and permission lifecycle.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:320,height:740},reducedMotion:"reduce"}),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/party-fixture",r=>r.fulfill({contentType:"text/html",body:'<!doctype html><html lang="he" dir="rtl"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><div id="host"></div></html>'}));
 await page.route("**/party-directory.mjs",async r=>r.fulfill({contentType:"text/javascript",body:await readFile("apps/connected/party-directory.mjs","utf8")}));
 await page.goto("http://127.0.0.1:4173/party-fixture");
 await page.evaluate(async()=>{
  const {mountPartyDirectory}=await import("/party-directory.mjs");
  const rows=[],matters=[],receipts=[],saved=new Map();window.calls=[];window.reader=false;
  let lose=true;
  window.dispose=mountPartyDirectory(document.querySelector("#host"),{workspace:"w",current:()=>true,matters:[{id:"existing",title:"תיק קיים לדוגמה"}],api:async(path,p)=>{
   if(p.workspace!=="w")throw Error("scope");
   if(path==="/api/party-list")return rows.map(x=>({...x,can_link:!window.reader}));
   if(path==="/api/party-capabilities")return {can_create:!window.reader};
   if(path==="/api/party-receipts")return receipts;
   if(path==="/api/party-matter-list")return matters;
   if(path==="/api/party-command"){
    window.calls.push(structuredClone(p));if(saved.has(p.operation))return saved.get(p.operation);
    if(p.action==="create")rows.push({id:"party-a",display_name:p.name,kind:p.kind});
    else matters.push({id:p.matter??"new-matter",title:p.title??"תיק קיים לדוגמה",roles:[p.role]});
    const response={status:"saved",party:"party-a",matter:p.action==="create"?null:matters.at(-1).id};
    saved.set(p.operation,response);receipts.unshift({created_at:"2026-12-27T18:00:00Z",operation_id:p.operation,response});
    if(lose){lose=false;throw Error("lost reply");}return response;
   }throw Error("unexpected");
  }});
 });
 const root=page.locator("#host");
 await root.getByText("לקוחות וצדדים",{exact:true}).click();
 await root.getByText("לקוח או צד חדש ללא תיק",{exact:true}).click();
 await root.getByLabel("שם לקוח או צד").fill("לקוח סינתטי עצמאי");
 await root.getByRole("button",{name:"יצירת צד עצמאי"}).click();
 await root.getByRole("button",{name:"בדיקת אותה שמירה מחדש"}).click();
 await root.getByText("אין תיקים זמינים לצד זה.",{exact:true}).waitFor();
 assert.deepEqual(await page.evaluate(()=>window.calls[0]),await page.evaluate(()=>window.calls[1]));
 await root.getByText("פתיחת תיק חדש לצד",{exact:true}).click();
 await root.getByLabel("שם תיק חדש").fill("תיק חדש לדוגמה");
 await root.getByRole("button",{name:"פתיחת תיק ושיוך"}).click();
 await root.locator(".finance-terms-row strong").filter({hasText:"תיק חדש לדוגמה"}).waitFor();
 await root.getByText("שיוך לתיק קיים",{exact:true}).click();
 const form=root.locator("form").filter({has:page.getByLabel("תיק קיים",{exact:true})});
 await form.getByLabel("תיק קיים",{exact:true}).selectOption("existing");
 await form.getByRole("button",{name:"שיוך לתיק",exact:true}).click();
 await root.locator(".finance-terms-row strong").filter({hasText:"תיק קיים לדוגמה"}).waitFor();
 await root.getByText("אישורי שמירה אישיים",{exact:true}).click();
 assert.equal(await root.getByText(/2026-12-27T18:00:00Z/).count(),3);
 await root.getByText("לקוחות וצדדים",{exact:true}).click();
 await page.evaluate(()=>window.reader=true);
 await root.getByText("לקוחות וצדדים",{exact:true}).click();
 await root.getByRole("button",{name:"לקוח סינתטי עצמאי",exact:true}).click();
 await root.getByRole("heading",{name:"לקוח סינתטי עצמאי"}).waitFor();
 assert.equal(await root.getByText("לקוח או צד חדש ללא תיק",{exact:true}).count(),0);
 assert.equal(await root.getByText("פתיחת תיק חדש לצד",{exact:true}).count(),0);
 await page.evaluate(()=>window.dispose());assert.equal(await root.locator("details").count(),0);assert.deepEqual(errors,[]);
 console.log("Standalone party: lost reply after commit, reciprocal creation, linking, receipts and reader boundary");
}finally{await browser.close();}
