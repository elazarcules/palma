// Synthetic browser lifecycle fixture. Actual authorization is covered by SQL/HTTP.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:320,height:740},reducedMotion:"reduce"}),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/commercial-fixture",r=>r.fulfill({contentType:"text/html",body:'<!doctype html><html lang="he" dir="rtl"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><div id="host"></div></html>'}));
 await page.route("**/matter-commercial.mjs",async r=>r.fulfill({contentType:"text/javascript",body:await readFile("apps/connected/matter-commercial.mjs","utf8")}));
 await page.goto("http://127.0.0.1:4173/commercial-fixture");
 await page.evaluate(async()=>{
  const {mountMatterCommercial}=await import("/matter-commercial.mjs");
  const client={id:"client-a",display_name:"לקוח סינתטי",roles:["client"],can_link:true};
  const payer={id:"payer-a",display_name:"משלם סינתטי",roles:["payer"],can_link:true};
  const parts=[],versions=[],receipts=[];window.calls=[];window.readOnly=false;window.reviewer=false;window.solo=false;let lost=true;const reviews=new Map(),snapshots=new Map(),contracts=new Map();
  window.dispose=mountMatterCommercial(document.querySelector("#host"),{workspace:"workspace-a",matter:"matter-a",current:()=>true,api:async(path,p)=>{
   if(p.workspace!=="workspace-a"||p.matter&&p.matter!=="matter-a")throw Error("scope");
   if(path==="/api/matter-party-capabilities")return {can_link:!window.readOnly};
   if(path==="/api/matter-party-list")return structuredClone(parts);
   if(path==="/api/party-list")return [client,payer];
   if(path==="/api/finance-entities")return [{id:"entity-a",label:"ישות א",permission:window.readOnly?"read":"edit"},{id:"entity-b",label:"ישות ב",permission:"read"}];
   if(path==="/api/finance-term-version")return {id:p.object,version:p.version,kind:"fee-template",title:"תבנית קבועה",state:"draft",effective_from:"2026-01-01",effective_until:null,terms:{currency:"ILS",items:[{id:"fixed",kind:"fixed",amount:500000}]}};
   if(path==="/api/finance-terms")return p.entity==="entity-a"?[{id:"template-a",version:1,kind:"fee-template",title:"תבנית קבועה"}]:[];
   if(path==="/api/finance-agreement-list")return p.entity==="entity-a"?versions.slice(0,1):[];
   if(path==="/api/finance-agreement-history")return versions;
   if(path==="/api/finance-agreement-receipts")return p.entity==="entity-a"?receipts:[];
   if(path==="/api/finance-contract-read"){
    return contracts.get(p.version)??{status:"missing",version:p.version,latestRevision:0,canEdit:!window.readOnly,deliverable:false,postable:false};
   }
   if(path==="/api/finance-contract-save"){
    const d={status:"saved",version:p.version,revision:p.expected+1,latestRevision:p.expected+1,canEdit:true,deliverable:false,postable:false,payload:{schema:"palma-contract-draft-v1",label:"unsigned-unreviewed-draft",issuer:"ישות קבועה לדוגמה",parties:[],clauses:p.clauses}};
    contracts.set(p.version,d);return d;
   }
   if(path==="/api/finance-snapshot-read"||path==="/api/finance-snapshot-create"){
    const existing=snapshots.get(p.version),state=reviews.get(p.version),eligible=!window.readOnly&&p.version===versions[0]?.version&&["internally-reviewed","self-reviewed"].includes(state);
    if(existing)return existing;
    if(path==="/api/finance-snapshot-read")return {status:"missing",version:p.version,postable:false,canCreate:eligible};
    if(!eligible)throw Error("snapshot not eligible");
    const v=versions.find(x=>x.version===p.version);
    const snapshot={status:"saved",version:p.version,postable:false,canCreate:false,digest:"a".repeat(64),created_at:"2026-12-27T18:00:00Z",payload:{schema:"palma-commercial-snapshot-v1",agreement:p.agreement,version:p.version,signed:false,postable:false,legal_text_complete:false,entity:{label:"ישות קבועה לדוגמה"},matter:{title:"תיק קבוע לדוגמה"},parties:v.parties.map(b=>({...b,name:b.party===client.id?client.display_name:payer.display_name})),effective_from:v.effective_from,effective_until:v.effective_until,template:{id:v.template_id,version:v.template_version,kind:"fee-template",title:"תבנית קבועה",state:"draft",effective_from:"2026-01-01",effective_until:null,terms:{currency:"ILS",items:[{id:"fixed",kind:"fixed",amount:500000}]}},rate:null,review:{state}}};
    snapshots.set(p.version,snapshot);return snapshot;
   }
   if(path==="/api/finance-review-status"){
    const state=reviews.get(p.version)??"draft";
    return {version:p.version,state,latest:p.version===versions[0]?.version,bound:true,postable:false,events:[],canSubmit:state==="draft"&&!window.readOnly,canDecide:state==="in-review"&&window.reviewer,canSelfReview:state==="draft"&&window.solo&&!window.readOnly};
   }
   if(path==="/api/finance-review-command"){
    window.calls.push(structuredClone(p));reviews.set(p.version,p.action==="submit"?"in-review":p.action==="approve"?"internally-reviewed":p.action==="self-review"?"self-reviewed":"changes-requested");return {status:"saved",postable:false};
   }
   if(path==="/api/finance-agreement-parties")return {binding:"explicit-draft",postable:false,parties:versions.find(v=>v.version===p.version).parties.map(b=>({...b,name:b.party===client.id?client.display_name:payer.display_name}))};
   if(path==="/api/party-command"){window.calls.push(structuredClone(p));parts.push(p.action==="create"?client:payer);return {status:"saved"};}
   if(path==="/api/finance-agreement-save-bound"){
    window.calls.push(structuredClone(p));if(lost){lost=false;throw Error("lost acknowledgment");}
    const v={id:"agreement-a",version:p.expected+1,template_id:p.template,template_version:p.templateVersion,rate_id:p.rate,rate_version:p.rateVersion,effective_from:p.from,effective_until:p.until,parties:p.parties};versions.unshift(v);receipts.unshift({operation_id:p.operation,response:{version:v.version},created_at:"2026-12-27T10:00:00Z"});
    return {status:"saved",state:"draft",postable:false,partyBinding:"explicit-draft"};
   }throw Error("unexpected "+path);
  }});
 });
 const root=page.locator("#host");
 await root.getByText("צדדים והסכמי שכר טרחה",{exact:true}).click();
 await root.getByText("יש לשייך לקוח לתיק לפני יצירת הסכם.",{exact:true}).waitFor();
 assert.equal(await root.getByLabel("ישות מנפיקה").count(),0);
 await root.getByText("יצירת צד חדש",{exact:true}).click();
 await root.getByLabel("שם צד חדש").fill("לקוח סינתטי");
 await root.getByRole("button",{name:"יצירה ושיוך לתיק",exact:true}).click();
 await root.getByLabel("ישות מנפיקה").waitFor();
 await root.getByText("שיוך צד קיים",{exact:true}).click();
 const linkForm=root.getByLabel("צד קיים").locator("xpath=ancestor::form");
 await linkForm.getByLabel("צד קיים").selectOption("payer-a");
 await linkForm.getByLabel("תפקיד בתיק").selectOption("payer");
 await linkForm.getByRole("button",{name:"שיוך לתיק",exact:true}).click();
 await root.locator(".finance-terms-row strong").filter({hasText:"משלם סינתטי"}).waitFor();
 await root.getByLabel("ישות מנפיקה").selectOption("entity-a");
 await root.getByRole("button",{name:"טיוטת הסכם חדשה",exact:true}).click();
 const form=root.locator("form").filter({has:page.getByLabel("תבנית שכר טרחה")});
 await form.getByLabel("לקוח סינתטי",{exact:true}).check();
 
 await form.getByLabel("תבנית שכר טרחה").selectOption("template-a:1");
 await form.getByLabel("תחולה מוצעת",{exact:true}).fill("2027-01-01");
 await form.getByRole("region",{name:"סקירת תנאי התמחור"}).getByText(/קבוע.*5,000/).waitFor();
 await form.getByRole("button",{name:"שמירת טיוטת הסכם"}).click();
 await root.getByText("בחר לקוח, משלם ותבנית, ובדוק תאריכים.",{exact:true}).waitFor();assert.equal(await page.evaluate(()=>window.calls.length),2);
 await form.getByLabel("משלם סינתטי",{exact:true}).check();await form.getByRole("button",{name:"שמירת טיוטת הסכם"}).click();
 await root.getByRole("button",{name:"בדיקת אותה שמירה מחדש"}).click();
 await root.getByText("נשמר. לא הופק מסמך או חיוב.",{exact:true}).waitFor();
 const calls=await page.evaluate(()=>window.calls);assert.equal(calls.length,4);assert.deepEqual(calls[2],calls[3]);assert.deepEqual(calls[2].parties,[{party:"client-a",role:"client"},{party:"payer-a",role:"payer"}]);
 await root.getByRole("button",{name:"גרסאות הסכם תבנית קבועה"}).click();
 await root.getByText("גרסה 1 · 2027-01-01",{exact:true}).click();
 await root.getByText("משלם · משלם סינתטי",{exact:true}).waitFor();
 await root.getByText(/קבוע.*5,000/).filter({visible:true}).waitFor();
 await root.getByRole("button",{name:"יצירת גרסת הסכם חדשה"}).click();
 assert.equal(await root.getByLabel("לקוח סינתטי",{exact:true}).isChecked(),true);
 assert.equal(await root.getByLabel("משלם סינתטי",{exact:true}).isChecked(),true);
 await root.getByLabel("ישות מנפיקה").selectOption("entity-b");
 await root.getByText("אין טיוטות הסכם בישות זו.",{exact:true}).waitFor();
 assert.equal(await root.getByRole("button",{name:"טיוטת הסכם חדשה"}).count(),0);
 assert.equal(await root.getByText("משלם · משלם סינתטי",{exact:true}).count(),0);
 await root.getByLabel("ישות מנפיקה").selectOption("entity-a");
 await root.getByRole("button",{name:"גרסאות הסכם תבנית קבועה"}).click();
 await root.getByText("גרסה 1 · 2027-01-01",{exact:true}).click();
 await root.getByRole("button",{name:"שליחה לסקירה פנימית",exact:true}).click();
 await root.getByText("נשמר. לא הופק מסמך או חיוב.",{exact:true}).waitFor();
 await root.getByRole("button",{name:"גרסאות הסכם תבנית קבועה"}).click();
 await root.getByText("גרסה 1 · 2027-01-01",{exact:true}).click();
 await root.getByText("ממתין לסקירה פנימית",{exact:true}).waitFor();
 assert.equal(await root.getByRole("button",{name:"אישור פנימי בלבד"}).count(),0);
 await root.getByText("צדדים והסכמי שכר טרחה",{exact:true}).click();
 await page.evaluate(()=>{window.readOnly=true;window.reviewer=true;});
 await root.getByText("צדדים והסכמי שכר טרחה",{exact:true}).click();
 await root.getByLabel("ישות מנפיקה").waitFor();
 assert.equal(await root.getByText("יצירת צד חדש",{exact:true}).count(),0);
 await root.getByLabel("ישות מנפיקה").selectOption("entity-a");
 await root.getByRole("button",{name:"גרסאות הסכם תבנית קבועה"}).click();
 await root.getByText("גרסה 1 · 2027-01-01",{exact:true}).click();
 await root.getByRole("button",{name:"אישור פנימי בלבד",exact:true}).click();
 await root.getByText("נשמר. לא הופק מסמך או חיוב.",{exact:true}).waitFor();
 await root.getByRole("button",{name:"גרסאות הסכם תבנית קבועה"}).click();
 await root.getByText("גרסה 1 · 2027-01-01",{exact:true}).click();
 await root.getByText("עבר סקירה פנימית",{exact:true}).waitFor();
 assert.equal(await root.getByRole("button",{name:"אישור פנימי בלבד"}).count(),0);
 await root.getByText("צדדים והסכמי שכר טרחה",{exact:true}).click();
 await page.evaluate(()=>{window.readOnly=false;window.reviewer=false;window.solo=true;});
 await root.getByText("צדדים והסכמי שכר טרחה",{exact:true}).click();
 await root.getByLabel("ישות מנפיקה").selectOption("entity-a");
 await root.getByRole("button",{name:"גרסאות הסכם תבנית קבועה"}).click();
 await root.getByText("גרסה 1 · 2027-01-01",{exact:true}).click();
 await root.getByRole("button",{name:"יצירת גרסת הסכם חדשה"}).click();
 await form.getByLabel("תחולה מוצעת",{exact:true}).fill("2027-02-01");
 await form.getByRole("region",{name:"סקירת תנאי התמחור"}).getByText(/קבוע.*5,000/).waitFor();
 await form.getByRole("button",{name:"שמירת טיוטת הסכם"}).click();
 await root.getByText("נשמר. לא הופק מסמך או חיוב.",{exact:true}).waitFor();
 await root.getByRole("button",{name:"גרסאות הסכם תבנית קבועה"}).click();
 await root.getByText("גרסה 2 · 2027-02-01",{exact:true}).click();
 const self=root.getByRole("button",{name:"תיעוד סקירה עצמית",exact:true});
 await self.waitFor();const beforeSelf=await page.evaluate(()=>window.calls.length);
 await self.click();
 assert.equal(await page.evaluate(()=>window.calls.length),beforeSelf);
 for(const label of ["בדקתי את הצדדים והמשלם","בדקתי את התעריפים, תנאי התשלום והתחולה","בדקתי את התנאים ואת הצורך בבדיקה מקצועית נוספת"])await root.getByLabel(label,{exact:true}).check();
 await self.click();
 await root.getByText("נשמר. לא הופק מסמך או חיוב.",{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.calls.at(-1).action),"self-review");
 await root.getByRole("button",{name:"גרסאות הסכם תבנית קבועה"}).click();
 await root.getByText("גרסה 2 · 2027-02-01",{exact:true}).click();
 await root.getByRole("region",{name:"סקירה פנימית"}).getByText("סקירה עצמית מתועדת",{exact:true}).waitFor();
 await root.getByText("עותק תנאים מסחריים קבוע",{exact:true}).click();
 await root.getByRole("button",{name:"הכנת עותק תנאים קבוע",exact:true}).click();
 await root.getByText("נשמר. לא הופק מסמך או חיוב.",{exact:true}).waitFor();
 await root.getByRole("button",{name:"גרסאות הסכם תבנית קבועה"}).click();
 await root.getByText("גרסה 2 · 2027-02-01",{exact:true}).click();
 await root.getByText("עותק תנאים מסחריים קבוע",{exact:true}).click();
 await root.getByText("ישות קבועה לדוגמה",{exact:true}).waitFor();
 await root.getByText(/טביעת SHA-256 של נתוני העותק/).waitFor();
 assert.equal(await root.getByRole("button",{name:"הכנת עותק תנאים קבוע"}).count(),0);
 await root.getByText("ניסוח טיוטת הסכם ללקוח",{exact:true}).click();
 await root.getByRole("button",{name:"ניסוח הסכם",exact:true}).click();
 for(const label of ["זהות הצדדים וסמכות חתימה","מהות השירות וגבולותיו","שכר טרחה ותעריפים","מועדי ותנאי תשלום","הוצאות בנפרד משכר טרחה","פיקדונות ונאמנות","מיסוי ומע״מ","שינויים בהתקשרות","סיום והתחשבנות","תנאי הסכמה וחתימה"])await root.getByLabel(label,{exact:true}).fill("נוסח סינתטי לבדיקה");
 await root.getByRole("button",{name:"שמירת נוסח טיוטה",exact:true}).click();
 await root.getByText("נשמר. לא הופק מסמך או חיוב.",{exact:true}).waitFor();
 await root.getByRole("button",{name:"גרסאות הסכם תבנית קבועה"}).click();
 await root.getByText("גרסה 2 · 2027-02-01",{exact:true}).click();
 await root.getByText("ניסוח טיוטת הסכם ללקוח",{exact:true}).click();
 await root.getByText("נוסח 1 · טיוטה לא מאושרת",{exact:true}).waitFor();

 assert.equal(await root.getByRole("button",{name:"אישור פנימי בלבד",exact:true}).count(),0);
 await page.evaluate(()=>window.dispose());assert.equal(await root.locator("details").count(),0);assert.deepEqual(errors,[]);
 console.log("Matter commercial: empty matter, explicit roles, exact retry, pinned history, read scope and disposal");
}finally{await browser.close();}
