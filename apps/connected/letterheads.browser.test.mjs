// Synthetic browser fixture. SQL tests are authoritative for access.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:320,height:740},reducedMotion:"reduce"}),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/letterhead-fixture",r=>r.fulfill({contentType:"text/html",body:'<!doctype html><html lang="he" dir="rtl"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><div id="host"></div></html>'}));
 await page.route("**/letterheads.mjs",async r=>r.fulfill({contentType:"text/javascript",body:await readFile("apps/connected/letterheads.mjs","utf8")}));
 await page.goto("http://127.0.0.1:4173/letterhead-fixture");
 await page.evaluate(async()=>{
  const {mountLetterheads}=await import("/letterheads.mjs");
  const records={he:[],en:[],ar:[]},ops=new Map(),named=new Map(),defaults=[],profiles={he:null,en:null,ar:null};let language="he",defaultRevision=0,lose=true;window.owner=true;window.calls=[];const asset={id:"asset-fixture",label:"לוגו סינתטי",state:"normalized",digest:"f1f9bca8094c7b0513d34574bd765501b5ff7a116e08c2c4159bf2b3738e3134",width:2,height:1};
  window.dispose=mountLetterheads(document.querySelector("#host"),{workspace:"w",current:()=>true,api:async(path,p)=>{
   if(p.workspace!=="w")throw Error("scope");
   if(path==="/api/branch-profile-read")return window.branchProfiles?.[p.branch+":"+p.language]??{status:"missing",branch:p.branch,language:p.language,revision:0,contacts:[]};
   if(path==="/api/branch-profile-save"){if(!window.owner)throw Error("owner");window.branchProfiles??={};const r={status:"saved",branch:p.branch,language:p.language,revision:p.expected+1,contacts:structuredClone(p.contacts)};window.branchProfiles[p.branch+":"+p.language]=r;return r;}
   if(path==="/api/letterhead-context-select"){for(const [kind,scope] of [["entity",p.entity],["branch",p.branch]]){const row=(window.scopeDefaults??[]).find(x=>x.scope===scope&&x.kind===kind&&x.language===p.language&&x.family===p.family);if(row?.template)return {...named.get(row.template),selectionScope:kind};}return {status:"missing"};}
   if(path==="/api/office-branches")return window.branches??[];
   if(path==="/api/finance-entities")return [{id:"entity-fixture",label:"ישות סינתטית",permission:"edit"}];
   if(path==="/api/office-branch-save"){window.branches=[{id:p.branch,revision:p.expected+1,labels:p.labels}];return {status:"saved",revision:p.expected+1};}
   if(path==="/api/letterhead-scope-defaults")return (window.scopeDefaults??[]).filter(x=>x.kind===p.kind&&x.scope===p.scope);
   if(path==="/api/letterhead-scope-default"){window.scopeDefaults=[...(window.scopeDefaults??[]).filter(x=>!(x.kind===p.kind&&x.scope===p.scope&&x.language===p.language&&x.family===p.family)),{...p,revision:p.expected+1}];return {status:"saved"};}
   if(path==="/api/letterhead-scoped-select"){const row=(window.scopeDefaults??[]).find(x=>x.scope===p.scope&&x.kind===p.kind&&x.language===p.language&&x.family===p.family);return named.get(row?.template)??{status:"missing"};}
   if(path==="/api/office-profile-read")return profiles[p.language]??{status:"missing",language:p.language,revision:0,contacts:[]};
   if(path==="/api/office-profile-save"){if(!window.owner)throw Error("owner");const r={status:"saved",language:p.language,revision:p.expected+1,contacts:structuredClone(p.contacts)};profiles[p.language]=r;return r;}
   if(path==="/api/letterhead-library")return {canManage:window.owner,templates:[...named.values()].map(r=>({id:r.template,title:r.layout.title,language:r.language,family:r.family,revision:r.revision,archived:!!r.archived,lifecycleRevision:r.lifecycleRevision??0})),defaults};
   if(path==="/api/letterhead-named-read")return named.get(p.template)??{status:"missing"};
   if(path==="/api/letterhead-named-save"){if(!window.owner)throw Error("owner");const r={status:"saved",kind:"named",template:p.template,language:p.language,family:p.family,revision:p.expected+1,layout:structuredClone(p.layout)};named.set(p.template,r);return r;}
   if(path==="/api/letterhead-family-default"){if(!window.owner)throw Error("owner");const idx=defaults.findIndex(x=>x.language===p.language&&x.family===p.family);if(idx>=0)defaults.splice(idx,1);defaults.push({language:p.language,family:p.family,template:p.template,revision:p.expected+1});return {status:"saved"};}
   if(path==="/api/letterhead-lifecycle"){if(!window.owner)throw Error("owner");const r=named.get(p.template);if(!r)throw Error("missing");r.archived=p.archived;r.lifecycleRevision=p.expected+1;return {status:"saved"};}
   if(path==="/api/letterhead-select"){if(p.choice==="none")return {status:"none"};const id=p.template??defaults.find(x=>x.language===p.language&&x.family===p.family)?.template;const row=named.get(id);return row&&!row.archived?row:{status:"missing"};}
   if(path==="/api/brand-catalog")return window.owner||asset.state==="published"?[asset]:[];
   if(path==="/api/brand-read"){if(p.asset!==asset.id||p.digest!==asset.digest)throw Error("scope");return {...asset,png:"iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGPkSon6z8DAwAAACjUByYsPAFAAAAAASUVORK5CYII="};}
   if(path==="/api/brand-publish"){if(!window.owner||p.digest!==asset.digest)throw Error("scope");asset.state="published";return {status:"saved",state:"published"};}
   if(path==="/api/letterhead-catalog")return {canManage:window.owner,defaultLanguage:language,defaultRevision,templates:Object.entries(records).filter(([,a])=>a.length).map(([language,a])=>({language,revision:a.length,title:a.at(-1).layout.title}))};
   if(path==="/api/letterhead-resolve"){const l=p.language??language;return records[l][(p.revision??records[l].length)-1]??{status:"missing",language:l,revision:0};}
   if(path==="/api/letterhead-save"||path==="/api/letterhead-default"){
    if(!window.owner)throw Error("owner");window.calls.push(structuredClone(p));if(ops.has(p.operation))return ops.get(p.operation);
    let r;if(path==="/api/letterhead-save"){r={status:"saved",language:p.language,revision:p.expected+1,layout:structuredClone(p.layout)};records[p.language].push(r);}else{language=p.language;defaultRevision++;r={status:"saved",language,revision:defaultRevision};}
    ops.set(p.operation,r);if(lose){lose=false;throw Error("lost acknowledgment");}return r;
   }throw Error(path);
  }});
 });
 const root=page.locator("#host"),paper=root.locator(".letterhead-paper");
 await root.getByText("זהות משרדית ותבניות מסמכים",{exact:true}).click();
 await root.getByRole("button",{name:"הוסף שדה לכותרת עליונה",exact:true}).click();
 await root.getByLabel("כותרת עליונה שדה 1 תוכן",{exact:true}).fill("משרד סינתטי");
 await root.getByRole("button",{name:"הוסף שדה לכותרת עליונה",exact:true}).click();
 await root.getByLabel("כותרת עליונה שדה 2 סוג",{exact:true}).selectOption("email");
 await root.getByLabel("כותרת עליונה שדה 2 תוכן",{exact:true}).fill("office@example.invalid");
 await root.getByRole("button",{name:"העלה כותרת עליונה שדה 2",exact:true}).click();
 await root.getByLabel("כותרת עליונה שדה 1 עיצוב עצמאי",{exact:true}).check();
 await root.getByLabel("כותרת עליונה שדה 1 כיוון",{exact:true}).selectOption("ltr");
 await root.getByLabel("כותרת עליונה שדה 1 מודגש",{exact:true}).check();
 await root.getByRole("button",{name:"הוסף שדה לכותרת תחתונה",exact:true}).click();
 await root.getByLabel("כותרת תחתונה שדה 1 סוג",{exact:true}).selectOption("page-number");
 assert.equal(await paper.locator("header > div").first().textContent(),"office@example.invalid");
 assert.equal(await paper.locator("header > div").first().getAttribute("dir"),"ltr");
 assert.equal(await paper.locator("footer").textContent(),"1");
 await root.getByRole("button",{name:"שמירת תבנית",exact:true}).click();
 await root.getByRole("button",{name:"בדיקת אותה שמירה מחדש",exact:true}).click();
 await root.getByText("נשמר.",{exact:true}).waitFor();
 assert.deepEqual(await page.evaluate(()=>window.calls[0]),await page.evaluate(()=>window.calls[1]));
 await root.getByText("לוגואים משרדיים",{exact:true}).click();
 await root.getByRole("button",{name:"הצגת לוגו לוגו סינתטי",exact:true}).click();
 await root.getByRole("button",{name:"אישור שימוש בלוגו לוגו סינתטי",exact:true}).click();
 await root.getByLabel("לוגו בכותרת עליונה",{exact:true}).selectOption("asset-fixture");
 await root.getByLabel("כותרת עליונה רוחב לוגו במ״מ",{exact:true}).fill("50");
 await root.getByLabel("כותרת עליונה יישור לוגו",{exact:true}).selectOption("center");
 await paper.locator("header canvas[width='2'][height='1']").waitFor();
 await root.getByRole("button",{name:"שמירת תבנית",exact:true}).click();
 await root.getByText("נשמר.",{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.calls.at(-1).layout.logos.header.digest),"f1f9bca8094c7b0513d34574bd765501b5ff7a116e08c2c4159bf2b3738e3134");
 assert.equal(await page.evaluate(()=>window.calls.at(-1).layout.logos.header.widthMm),50);

 await root.getByText("תבנית חדשה או שכפול",{exact:true}).click();
 await root.getByLabel("שם תבנית חדשה",{exact:true}).fill("הסכם סינתטי");
 await root.getByLabel("שפת תבנית",{exact:true}).selectOption("en");
 assert.equal(await root.getByLabel("שם תבנית חדשה",{exact:true}).inputValue(),"הסכם סינתטי");
 assert.equal(await root.getByLabel("שפת תבנית",{exact:true}).inputValue(),"he");

 await root.getByLabel("משפחת תבנית חדשה",{exact:true}).selectOption("contract");
 await root.getByLabel("שכפול העיצוב והתוכן הנוכחיים",{exact:true}).check();
 await root.getByRole("button",{name:"יצירת תבנית חדשה",exact:true}).click();
 await root.getByText("משפחת מסמכים: הסכמים",{exact:true}).waitFor();
 await root.getByText("ברירות מחדל למשפחות מסמכים",{exact:true}).click();
 await root.getByRole("button",{name:"קבע כברירת מחדל: הסכמים",exact:true}).click();
 await root.getByText("נשמר.",{exact:true}).waitFor();
 await root.getByText("בחירת תבנית למסמך",{exact:true}).click();
 await root.getByLabel("סוג המסמך",{exact:true}).selectOption("contract");
 await root.getByRole("button",{name:"בדיקת התבנית שנבחרה",exact:true}).click();
 await root.getByText("הסכם סינתטי · גרסה 1",{exact:true}).waitFor();
 await root.getByText("בחירת תבנית למסמך",{exact:true}).click();
 await root.getByText("פרטי המשרד המרכזיים",{exact:true}).click();
 await root.getByRole("button",{name:"הוספת פרט משרד",exact:true}).click();
 await root.getByLabel("פרט משרד 1 תוכן",{exact:true}).fill("שם משרד מרכזי");
 await root.getByRole("button",{name:"שמירת פרופיל המשרד",exact:true}).click();
 await root.getByText("נשמר.",{exact:true}).waitFor();
 const source=root.getByLabel("כותרת עליונה שדה 2 מקור בפרופיל",{exact:true});
 await source.selectOption({label:"שם משרד מרכזי"});
 await root.getByLabel("שפת תבנית",{exact:true}).selectOption("en");
 assert.equal(await root.getByLabel("שפת תבנית",{exact:true}).inputValue(),"he");
 await root.getByText("יש לשמור או לבטל את העריכה לפני מעבר לתבנית אחרת.",{exact:true}).waitFor();
 assert.equal(await root.getByLabel("כותרת עליונה שדה 2 תוכן",{exact:true}).inputValue(),"שם משרד מרכזי");
 await root.getByText("פרטי המשרד המרכזיים",{exact:true}).click();
 assert.equal(await root.getByRole("button",{name:"שמירת פרופיל המשרד",exact:true}).isDisabled(),true);
 await root.getByRole("button",{name:"שמירת תבנית",exact:true}).click();
 await root.getByText("נשמר.",{exact:true}).waitFor();
 await root.getByText("פרטי המשרד המרכזיים",{exact:true}).click();
 await root.getByLabel("פרט משרד 1 תוכן",{exact:true}).fill("שם משרד מעודכן");
 assert.equal(await root.getByRole("button",{name:"שמירת תבנית",exact:true}).isDisabled(),true);
 await root.getByRole("button",{name:"שמירת פרופיל המשרד",exact:true}).click();
 await root.getByText("נשמר.",{exact:true}).waitFor();
 assert.equal(await root.getByLabel("כותרת עליונה שדה 2 תוכן",{exact:true}).inputValue(),"שם משרד מרכזי");
 await root.getByRole("button",{name:"עדכן מהפרופיל: כותרת עליונה שדה 2",exact:true}).click();
 assert.equal(await root.getByLabel("כותרת עליונה שדה 2 תוכן",{exact:true}).inputValue(),"שם משרד מעודכן");
 await root.getByLabel("כותרת עליונה שדה 2 תוכן",{exact:true}).fill("שם ייחודי לתבנית");
 assert.equal(await root.getByLabel("כותרת עליונה שדה 2 מקור בפרופיל",{exact:true}).inputValue(),"");
 await root.getByRole("button",{name:"שמירת תבנית",exact:true}).click();
 await root.getByText("נשמר.",{exact:true}).waitFor();
 await root.getByLabel("שם התבנית",{exact:true}).fill("טיוטה שלא נשמרה");
 await root.getByRole("button",{name:"ביטול עריכות שלא נשמרו",exact:true}).click();
 assert.equal(await root.getByLabel("שם התבנית",{exact:true}).inputValue(),"הסכם סינתטי");
 await root.getByText("ניהול מחזור חיי התבנית",{exact:true}).click();
 await root.getByRole("button",{name:"הסר ברירת מחדל: הסכמים",exact:true}).click();
 await root.getByText("נשמר.",{exact:true}).waitFor();
 await root.getByText("ניהול מחזור חיי התבנית",{exact:true}).click();
 await root.getByRole("button",{name:"העברה לארכיון",exact:true}).click();
 await root.getByRole("button",{name:"אישור העברה לארכיון",exact:true}).click();
 await root.getByText("תבנית בארכיון. אפשר לעיין בגרסאות קודמות, אך לא לבחור אותה למסמך חדש.",{exact:true}).waitFor();
 assert.equal(await root.getByRole("button",{name:"שמירת תבנית",exact:true}).count(),0);
 await root.getByText("ניהול מחזור חיי התבנית",{exact:true}).click();
 await root.getByRole("button",{name:"שחזור תבנית מהארכיון",exact:true}).click();
 await root.getByRole("button",{name:"אישור שחזור",exact:true}).click();
 await root.getByRole("button",{name:"שמירת תבנית",exact:true}).waitFor();
 await root.getByText("לוגואים משרדיים",{exact:true}).click();
 await root.getByLabel("שם הלוגו",{exact:true}).fill("לוגו לפני העלאה");
 await root.getByLabel("קובץ לוגו",{exact:true}).setInputFiles({name:"synthetic.png",mimeType:"image/png",buffer:Buffer.from("synthetic")});
 await root.getByLabel("שפת תבנית",{exact:true}).selectOption("en");
 assert.equal(await root.getByLabel("שם הלוגו",{exact:true}).inputValue(),"לוגו לפני העלאה");
 assert.equal(await root.getByLabel("קובץ לוגו",{exact:true}).evaluate(x=>x.files.length),1);
 await root.getByRole("button",{name:"ביטול עריכות שלא נשמרו",exact:true}).click();
 await root.getByText("סניפים וישויות מנפיקות",{exact:true}).click();
 await root.getByLabel("שם הסניף עברית",{exact:true}).fill("סניף סינתטי");
 await root.getByLabel("שם הסניף English",{exact:true}).fill("Synthetic branch");
 await root.getByLabel("שם הסניף العربية",{exact:true}).fill("فرع تجريبي");
 await root.getByRole("button",{name:"שמירת סניף",exact:true}).click();
 await root.getByText("נשמר.",{exact:true}).waitFor();
 await root.getByText("סניפים וישויות מנפיקות",{exact:true}).click();
 await root.getByText("פרטי קשר של סניפים",{exact:true}).click();
 await root.getByLabel("סניף לפרטי קשר",{exact:true}).selectOption({label:"סניף סינתטי"});
 await root.getByRole("button",{name:"הוסף פרט קשר לסניף",exact:true}).click();
 await root.getByLabel("פרט סניף 1 תוכן",{exact:true}).fill("כתובת סניף סינתטית");
 await root.getByLabel("שפת תבנית",{exact:true}).selectOption("en");
 assert.equal(await root.getByLabel("שפת תבנית",{exact:true}).inputValue(),"he");
 await root.getByRole("button",{name:"שמירת פרטי קשר של סניף",exact:true}).click();
 await root.getByText("נשמר.",{exact:true}).waitFor();
 await root.getByText("סניפים וישויות מנפיקות",{exact:true}).click();
 await root.getByText("פרטי קשר של סניפים",{exact:true}).click();
 await root.getByLabel("סניף לפרטי קשר",{exact:true}).selectOption({label:"סניף סינתטי"});
 await root.getByRole("button",{name:"שלב פרט סניף 1 בכותרת תחתונה",exact:true}).click();
 await root.getByText("מקור: פרופיל סניף, גרסה 1",{exact:true}).waitFor();
 await root.getByRole("button",{name:"שמירת תבנית",exact:true}).click();
 await root.getByText("נשמר.",{exact:true}).waitFor();
 await root.getByText("סניפים וישויות מנפיקות",{exact:true}).click();
 await root.getByLabel("יחידה לברירת מחדל",{exact:true}).selectOption({label:"סניף: סניף סינתטי"});
 await root.getByLabel("תבנית ברירת מחדל ליחידה",{exact:true}).selectOption({label:"הסכם סינתטי"});
 await root.getByRole("button",{name:"שמירת ברירת מחדל ליחידה",exact:true}).click();
 await root.getByText("נשמר.",{exact:true}).waitFor();
 await root.getByText("בחירת תבנית למסמך",{exact:true}).click();
 await root.getByLabel("סניף לבחירת תבנית",{exact:true}).selectOption({label:"סניף סינתטי"});
 await root.getByLabel("ישות מנפיקה לבחירת תבנית",{exact:true}).selectOption({label:"ישות סינתטית"});
 await root.getByLabel("סוג המסמך",{exact:true}).selectOption("contract");
 await root.getByRole("button",{name:"בדיקת התבנית שנבחרה",exact:true}).click();
 await root.getByText(/הסכם סינתטי · גרסה/).waitFor();
 await root.getByText("מקור הבחירה: סניף",{exact:true}).waitFor();
 await root.getByText("בחירת תבנית למסמך",{exact:true}).click();
 await root.getByLabel("שפת תבנית",{exact:true}).selectOption("en");
 await paper.waitFor();
 assert.equal(await paper.getAttribute("dir"),"ltr");
 assert.equal(await paper.locator("header").textContent(),"");
 await root.getByRole("button",{name:"הוסף שדה לכותרת עליונה",exact:true}).click();
 await root.getByLabel("כותרת עליונה שדה 1 תוכן",{exact:true}).fill("Synthetic law office");
 await root.getByRole("button",{name:"שמירת תבנית",exact:true}).click();
 await root.getByRole("button",{name:"קבע כברירת מחדל",exact:true}).click();
 await root.getByText("ברירת מחדל: English · גרסה 1",{exact:true}).waitFor();
 await root.getByLabel("שפת תבנית",{exact:true}).selectOption("ar");
 await paper.waitFor();assert.equal(await paper.getAttribute("lang"),"ar");assert.equal(await paper.getAttribute("dir"),"rtl");
 await root.getByText("זהות משרדית ותבניות מסמכים",{exact:true}).click();
 await page.evaluate(()=>window.owner=false);
 await root.getByText("זהות משרדית ותבניות מסמכים",{exact:true}).click();
 await root.getByText("צפייה בלבד. ניהול תבניות לבעלי המרחב.",{exact:true}).waitFor();
 assert.equal(await root.getByRole("button",{name:"שמירת תבנית",exact:true}).count(),0);
 assert.equal(await paper.getAttribute("lang"),"en");
 assert.equal(await paper.locator("header").textContent(),"Synthetic law office");
 await page.evaluate(()=>window.dispose());assert.equal(await root.locator("details").count(),0);assert.deepEqual(errors,[]);
 console.log("Stationery: owner boundary, field ordering, style, exact retry, defaults and he/en/ar preview");
}finally{await browser.close();}
