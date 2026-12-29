// Synthetic browser HTTP fixtures; no live Storage/security or native-device claim.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
const w="10000000-0000-0000-0000-000000000001",other="10000000-0000-0000-0000-000000000002",actor="10000000-0000-0000-0000-000000000003",m="20000000-0000-0000-0000-000000000001",doc="30000000-0000-0000-0000-000000000001",item="40000000-0000-0000-0000-000000000001",version="50000000-0000-0000-0000-000000000001";
const fixtureFiles={"/connected-capture-fixture":"apps/connected/index.html","/app.mjs":"apps/connected/app.mjs","/sign-drafts.mjs":"apps/connected/sign-drafts.mjs","/sign-draft-session.mjs":"apps/connected/sign-draft-session.mjs","/sign-drafts.css":"apps/connected/sign-drafts.css","/letterheads.mjs":"apps/connected/letterheads.mjs","/party-directory.mjs":"apps/connected/party-directory.mjs","/matter-commercial.mjs":"apps/connected/matter-commercial.mjs","/finance-terms.mjs":"apps/connected/finance-terms.mjs","/capture.mjs":"apps/connected/capture.mjs","/time-live-view.mjs":"apps/connected/time-live-view.mjs","/packages/design-system/time-live.mjs":"packages/design-system/time-live.mjs","/packages/design-system/worktime.mjs":"packages/design-system/worktime.mjs","/calendar.mjs":"apps/connected/calendar.mjs","/calendar-split.mjs":"apps/connected/calendar-split.mjs","/calendar-adjustment.mjs":"apps/connected/calendar-adjustment.mjs","/calendar-adjustment-review.mjs":"apps/connected/calendar-adjustment-review.mjs","/capture.css":"apps/connected/capture.css","/evidence-reader.mjs":"apps/connected/evidence-reader.mjs","/evidence-reader.css":"apps/connected/evidence-reader.css","/packages/design-system/attention-policy.mjs":"packages/design-system/attention-policy.mjs","/packages/design-system/cascade.mjs":"packages/design-system/cascade.mjs"};
const bytes=Buffer.from("%PDF-1.4\n% synthetic browser fixture");
let receipt=null,filing=null,prepares=[],uploads=0,finishCalls=0,filingCalls=0,release;
try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:"reduce"}),errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/*",async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(fixtureFiles[path])return route.fulfill({contentType:path.endsWith(".mjs")?"text/javascript":path.endsWith(".css")?"text/css":"text/html",body:await readFile(fixtureFiles[path],"utf8")});
  if(!path.startsWith("/api/"))return route.continue();
  const reply=(data,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
  if(path==="/api/upload-inbox"){
   uploads++;assert.equal(req.headers()["x-palma-workspace"],w);assert.equal(req.headers()["x-palma-request"],receipt.request);assert.deepEqual(req.postDataBuffer(),bytes);
   // Simulate a lost acknowledgement after the server receives the bytes.
   return reply({error:"unknown"},502);
  }
  const p=req.postDataJSON();
  if(path==="/api/login")return reply({actor});
  if(path==="/api/time-snapshot")return reply({state:"idle",revision:0,server_now:new Date().toISOString()});
  if(path==="/api/workspaces")return reply([{id:w,name:"ראשי"},{id:other,name:"נוסף"}]);
  if(path==="/api/workspace-core")return reply({workspace:{id:p.workspace},matters:[{id:m,title:"תיק דמה"}],resources:[{id:doc,matter_id:m,kind:"document",title:"מסמך דמה",status:"open"}]});
  if(path==="/api/workspace-versions")return reply({workspace:p.workspace,versions:[]});
  if(path==="/api/list-inbox")return reply(p.workspace===w&&receipt?[receipt]:[]);
  if(path==="/api/prepare-inbox"){
   prepares.push(p.request);assert.equal(p.workspace,w);
   if(!receipt)receipt={item,workspace:w,request:p.request,label:p.label,mime:p.mime,bytes:p.bytes,state:"awaiting_upload"};
   else assert.equal(p.request,receipt.request);
   return reply(receipt);
  }
  if(path==="/api/finish-inbox"){
   finishCalls++;assert.equal(p.request,receipt.request);
   if(finishCalls===1)return reply({error:"unknown"},503);
   receipt={...receipt,state:"received_quarantined"};return reply(receipt);
  }
  if(path==="/api/prepare-inbox-filing"){
   filingCalls++;assert.equal(p.workspace,w);assert.equal(p.request,receipt.request);assert.equal(p.document,doc);assert.equal(p.confirmed,true);
   filing={...receipt,document:doc,version,number:1,state:"queued"};return reply(filing);
  }
  if(path==="/api/get-inbox-filing"){
   await new Promise(r=>release=r);
   try{return await reply({...filing,state:"received_processing"});}catch{return;}
  }
  return reply({},404);
 });
 await page.goto("http://127.0.0.1:4173/connected-capture-fixture");
 await page.locator("#email").fill("test@example.invalid");await page.locator("#password").fill("synthetic");await page.getByRole("button",{name:"התחברות",exact:true}).click();
 const root=page.locator("#capture");
 await root.getByText("אין פריטי קליטה במרחב זה.").waitFor();
 assert.ok(await root.getByText("שמירה לתיבת הנכנס הפרטית במרחב:",{exact:false}).isVisible());
 const save=root.getByRole("button",{name:"שמירה בפאלמה",exact:true});assert.ok(await save.isDisabled());
 await root.locator("#capture-file").setInputFiles({name:"bad.txt",mimeType:"text/plain",buffer:Buffer.from("test")});
 await root.getByText("הקובץ אינו עומד בדרישות הסוג, השם או הגודל.").waitFor();assert.ok(await save.isDisabled());assert.equal(prepares.length,0);
 await root.locator("#capture-file").setInputFiles({name:"חוזה.pdf",mimeType:"application/pdf",buffer:bytes});
 await save.click();
 await root.getByText("לא ניתן לאמת את הקליטה.",{exact:false}).waitFor();
 assert.equal(uploads,1);assert.ok(await root.locator("#capture-file").isDisabled());
 await root.getByRole("button",{name:"בדיקה והמשך קליטה",exact:true}).click();
 await root.locator(".capture-item").getByText("נקלט בהסגר — טרם נסרק").waitFor();
 assert.equal(prepares.length,2);assert.equal(prepares[0],prepares[1]);assert.equal(uploads,1);
 const fileButton=root.getByRole("button",{name:"אישור תיוק כגרסה חדשה",exact:true});
 assert.ok(await fileButton.isDisabled());assert.equal(filingCalls,0);
 await root.getByRole("combobox",{name:"מסמך יעד עבור חוזה.pdf"}).selectOption(doc);
 await fileButton.click();await root.getByText("ממתין להעתקה · גרסה 1").waitFor();assert.equal(filingCalls,1);
 await root.getByRole("button",{name:"בדיקת תיוק",exact:true}).click();
 await page.locator("#workspace").selectOption(other);
 await root.getByText("אין פריטי קליטה במרחב זה.").waitFor();
 release?.();await page.waitForTimeout(100);
 assert.equal(await root.getByText("חוזה.pdf",{exact:true}).count(),0);
 assert.equal(await root.getByText("הועבר להסגר המסמכים",{exact:false}).count(),0);
 assert.ok(await root.getByRole("button",{name:"שמירה בפאלמה",exact:true}).isDisabled());
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 assert.deepEqual(errors,[]);console.log("Connected Quick Capture browser fixture passed");
}finally{release?.();await browser.close();}
