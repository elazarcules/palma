// Browser test with synthetic HTTP fixtures, not live Supabase authorization evidence.
import assert from "node:assert/strict";
import {assertSemanticPillColors} from "../../packages/design-system/semantic-cascade.browser.mjs";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
const w="10000000-0000-0000-0000-000000000001",other="10000000-0000-0000-0000-000000000002",actor="10000000-0000-0000-0000-000000000003",m="20000000-0000-0000-0000-000000000001",doc="30000000-0000-0000-0000-000000000001",v="40000000-0000-0000-0000-000000000001";
let release;const gate=new Promise(r=>release=r);let requests=0,workspaceReads=0,readerReads=0;
const peer="10000000-0000-0000-0000-000000000004",grantId="10000000-0000-0000-0000-000000000005";
let shared=false,availabilityCalls=0;const dayQueries=[],previewQueries=[],recordQueries=[];
try{
 const page=await browser.newPage({viewport:{width:1100,height:800}}),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/*",async route=>{
  const path=new URL(route.request().url()).pathname;
  const files={"/connected-fixture":"apps/connected/index.html","/app.mjs":"apps/connected/app.mjs","/sign-drafts.mjs":"apps/connected/sign-drafts.mjs","/sign-draft-session.mjs":"apps/connected/sign-draft-session.mjs","/sign-drafts.css":"apps/connected/sign-drafts.css","/letterheads.mjs":"apps/connected/letterheads.mjs","/party-directory.mjs":"apps/connected/party-directory.mjs","/matter-commercial.mjs":"apps/connected/matter-commercial.mjs","/finance-terms.mjs":"apps/connected/finance-terms.mjs","/capture.mjs":"apps/connected/capture.mjs","/time-live-view.mjs":"apps/connected/time-live-view.mjs","/packages/design-system/time-live.mjs":"packages/design-system/time-live.mjs","/packages/design-system/worktime.mjs":"packages/design-system/worktime.mjs","/calendar.mjs":"apps/connected/calendar.mjs","/calendar-split.mjs":"apps/connected/calendar-split.mjs","/calendar-adjustment.mjs":"apps/connected/calendar-adjustment.mjs","/calendar-adjustment-review.mjs":"apps/connected/calendar-adjustment-review.mjs","/capture.css":"apps/connected/capture.css","/evidence-reader.mjs":"apps/connected/evidence-reader.mjs","/evidence-reader.css":"apps/connected/evidence-reader.css","/packages/design-system/attention-policy.mjs":"packages/design-system/attention-policy.mjs","/packages/design-system/cascade.mjs":"packages/design-system/cascade.mjs"};
  if(files[path])return route.fulfill({contentType:path.endsWith(".mjs")?"text/javascript":path.endsWith(".css")?"text/css":"text/html",body:await readFile(files[path],"utf8")});
  if(!path.startsWith("/api/"))return route.continue();
  const p=route.request().postDataJSON();const reply=(data,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
  if(path==="/api/login")return reply({actor});
  if(path==="/api/time-snapshot")return reply({state:"idle",revision:0,server_now:new Date().toISOString()});
  if(path==="/api/workspaces"){workspaceReads++;return reply([{id:w,name:"ראשי"},{id:other,name:"נוסף"}]);}
  if(path==="/api/workspace-core")return reply({workspace:{id:p.workspace,kind:"firm"},matters:[{id:m,title:p.workspace===w?"תיק ראשי":"תיק נוסף"}],resources:[{id:doc,matter_id:m,kind:"document",title:"מסמך דמה",status:"open"}]});
  if(path==="/api/team-page")return reply({workspace:p.workspace,matter:null,items:[{user_id:actor,email:p.workspace===w?"first@example.invalid":"second@example.invalid",role:"owner",active:true}],next:null});
  if(path==="/api/matter-people-page")return reply({workspace:p.workspace,matter:p.matter,items:[{user_id:actor,email:"participant@example.invalid",role:"lawyer",can_share:false}],next:null});
  if(path==="/api/calendar-preview"){previewQueries.push(p);return reply({count:0,revision:"a".repeat(64)});}
  if(path==="/api/calendar-record"){recordQueries.push(p);return reply({status:"created"});}
  if(path==="/api/calendar-list"){dayQueries.push(p);return reply({items:[],truncated:false,coverage:"own_workspace_calendar_only"});}
  if(path==="/api/calendar-availability-grants")return reply({items:shared&&p.workspace===w?[{id:grantId,viewer_id:peer,expires_at:"2027-02-08T10:00:00Z"}]:[],truncated:false});
  if(path==="/api/calendar-grant-availability"){assert.equal(p.workspace,w);assert.equal(p.viewer,peer);assert.equal(p.days,7);assert.equal(p.confirmed,true);shared=true;return reply(grantId);}
  if(path==="/api/calendar-revoke-availability"){assert.equal(p.grant,grantId);assert.equal(p.confirmed,true);shared=false;return reply(true);}
  if(path==="/api/calendar-freebusy"){
   availabilityCalls++;assert.equal(p.workspace,w);assert.deepEqual(p.actors,[actor,peer]);
   assert.equal(p.start,"2027-02-01T09:50:00.000Z");assert.equal(p.end,"2027-02-01T11:15:00.000Z");
   return reply({coverage:"consented_internal_workspace_calendars_only",participants:[{actor,state:"known",busy:[{start:"2027-02-01T10:15:00Z",end:"2027-02-01T10:45:00Z"}]},{actor:peer,state:"unknown",busy:[]}]});
  }
  if(path==="/api/workspace-versions"){
   requests++;if(requests===1){await gate;return reply({error:"fixture"},503);}
   return reply({workspace:p.workspace,versions:p.workspace===w?[{id:v,document_id:doc,version_no:1}]:[]});
  }
  if(path==="/api/evidence-reader"){
   readerReads++;assert.equal(p.workspace,w);assert.equal(p.version,v);
   const common={schema:"palma.reader.v1",workspace:w,version:v,extraction_sha256:"a".repeat(64),mode:p.mode,count:1,assurance:"extracted_text_not_original"};
   if(p.mode==="scan")return reply({...common,items:[{block:1,page:1,characters:7}],next_block:null});
   return reply({...common,block:1,offset:1,text:"30 ימים",characters:7,page:1,next_block:null,next_offset:null});
  }
  return reply({},404);
 });
 await page.goto("http://127.0.0.1:4173/connected-fixture");await assertSemanticPillColors(page);
 await page.locator("#email").fill("test@example.invalid");await page.locator("#password").fill("synthetic");await page.getByRole("button",{name:"התחברות",exact:true}).click();
 await page.getByRole("heading",{name:"תיק ראשי",exact:true}).waitFor();
 const team=page.locator("#team");
 await team.getByRole("button",{name:"הצגת הרשימה"}).click();
 await team.getByText("first@example.invalid",{exact:true}).waitFor();
 const people=page.locator("#matters section").filter({has:page.getByRole("heading",{name:"משתתפים בתיק",exact:true})}).last();
 await people.getByRole("button",{name:"הצגת הרשימה"}).click();
 await people.getByText("participant@example.invalid",{exact:true}).waitFor();
 assert.equal(workspaceReads,1);assert.equal(await page.locator("#versions").getAttribute("aria-busy"),"true");
 const input=page.getByRole("textbox",{name:"כותרת משימה או מסמך בתיק תיק ראשי"});
 await input.fill("טיוטה מקומית");await input.focus();release();
 await page.getByRole("button",{name:"טען גרסאות מחדש"}).waitFor();
 assert.equal(await input.inputValue(),"טיוטה מקומית");assert.ok(await input.evaluate(e=>e===document.activeElement));
 await page.getByRole("button",{name:"טען גרסאות מחדש"}).click();
 await page.locator("#versions").getByRole("checkbox").waitFor();
 assert.equal(await input.inputValue(),"טיוטה מקומית");assert.equal(requests,2);
 // Availability uses the selected event window plus buffers. Unknown must stay unknown.
 const calendar=page.locator("#calendar");
 await calendar.getByText("יומן אישי במרחב — בדיקה מקומית",{exact:true}).click();
 const date=calendar.getByLabel("יום לתצוגה (שעון ירושלים)");await date.fill("2027-03-26");
 await calendar.getByRole("button",{name:"טען יומן ליום הנבחר"}).click();
 await calendar.getByText("אין אירועים אישיים במרחב ביום זה.",{exact:true}).waitFor();
 assert.ok(dayQueries.some(q=>q.start==="2027-03-25T22:00:00.000Z"&&q.end==="2027-03-26T21:00:00.000Z"));
 const start=calendar.getByLabel("התחלה (שעון ירושלים)",{exact:true}),end=calendar.getByLabel("סיום (שעון ירושלים)",{exact:true});
 const check=calendar.getByRole("button",{name:"בדיקת התנגשויות",exact:true});
 await calendar.getByLabel("כותרת סינתטית").fill("מועד בדיקה");
 await start.fill("2027-03-26T02:30");await end.fill("2027-03-26T04:00");
 assert.equal(await start.evaluate(n=>n.validity.valid),false);
 await check.click();assert.equal(previewQueries.length,0);
 await start.fill("2027-10-31T01:30");await end.fill("2027-10-31T01:30");
 const first=calendar.getByLabel("מופע שעת ההתחלה",{exact:true}),last=calendar.getByLabel("מופע שעת הסיום",{exact:true});
 await first.waitFor();await last.waitFor();assert.equal(await first.inputValue(),"");assert.equal(await last.inputValue(),"");
 await check.click();assert.equal(previewQueries.length,0);
 await first.selectOption("2027-10-30T22:30:00.000Z");await last.selectOption("2027-10-30T23:30:00.000Z");
 await check.click();const save=calendar.getByRole("button",{name:"שמירת אירוע בדיקה",exact:true});await save.waitFor();
 assert.equal(previewQueries.length,1);assert.equal(previewQueries[0].start,"2027-10-30T22:30:00.000Z");assert.equal(previewQueries[0].end,"2027-10-30T23:30:00.000Z");
 await first.selectOption("2027-10-30T23:30:00.000Z");assert.equal(await save.count(),0);
 await first.selectOption("2027-10-30T22:30:00.000Z");await check.click();await save.click();
 await calendar.getByText("האירוע נשמר ביומן המקומי.",{exact:true}).waitFor();
 assert.equal(recordQueries.length,1);assert.equal(recordQueries[0].start,previewQueries[0].start);assert.equal(recordQueries[0].end,previewQueries[0].end);
 await start.fill("2027-02-01T12:00");await end.fill("2027-02-01T13:00");
 assert.equal(await first.isVisible(),false);assert.equal(await last.isVisible(),false);
 await calendar.getByLabel("מרווח לפני (דקות)").fill("10");
 await calendar.getByLabel("מרווח אחרי (דקות)").fill("15");
 await calendar.getByText("זמינות משותפת והרשאות — בדיקה מקומית",{exact:true}).click();
 await calendar.getByLabel(/מזהי משתתפים לבדיקה/).fill(actor+","+peer);
 await calendar.getByRole("button",{name:"בדוק זמינות משותפת"}).click();
 await calendar.getByText("נמצאה התנגשות בחלון המבוקש",{exact:true}).waitFor();
 await calendar.getByText("משתתף 2 · זמינות לא ידועה",{exact:true}).waitFor();
 assert.equal(availabilityCalls,1);
 await calendar.getByLabel("מרווח אחרי (דקות)").fill("20");
 assert.equal(await calendar.getByText("נמצאה התנגשות בחלון המבוקש",{exact:true}).count(),0);
 const give=calendar.getByRole("button",{name:"הענק הרשאת זמינות"});
 assert.equal(await give.isDisabled(),true);
 await calendar.getByLabel(/מזהה עמית מורשה/).fill(peer);
 await calendar.getByRole("checkbox",{name:/אני מאשר שעמית זה יראה/}).check();
 await give.click();await calendar.getByText("ההרשאה נוצרה.",{exact:true}).waitFor();
 await calendar.getByRole("button",{name:"בטל הרשאה",exact:true}).click();
 await calendar.getByRole("button",{name:"אישור ביטול הרשאה",exact:true}).click();
 await calendar.getByText("ההרשאה בוטלה.",{exact:true}).waitFor();
 await calendar.getByText("אין הרשאות פעילות.",{exact:true}).waitFor();
 assert.equal(shared,false);
 assert.equal(readerReads,0);
 const reader=page.getByRole("region",{name:"מציג טקסט מחולץ"});
 await reader.getByRole("button",{name:"פתח מציג ראיות"}).click();
 await reader.getByRole("button",{name:"מקטע 1 · עמוד 1 · 7 תווים"}).click();
 await reader.getByText("30 ימים",{exact:true}).waitFor();
 assert.equal(readerReads,2);
 await reader.getByRole("button",{name:"סגור מציג ראיות"}).click();
 assert.equal(await reader.getByText("30 ימים",{exact:true}).count(),0);
 await reader.getByRole("button",{name:"המשך קריאה"}).click();
 await reader.getByText("30 ימים",{exact:true}).waitFor();
 assert.equal(readerReads,3);
 await page.locator("#workspace").selectOption(other);
 await page.getByRole("heading",{name:"תיק נוסף",exact:true}).waitFor();
 assert.equal(await team.getByText("first@example.invalid",{exact:true}).count(),0);
 assert.equal(await page.getByText("participant@example.invalid",{exact:true}).count(),0);
 await team.getByRole("button",{name:"הצגת הרשימה"}).click();
 await team.getByText("second@example.invalid",{exact:true}).waitFor();
 await page.getByText("אין גרסאות מוכנות.",{exact:false}).waitFor();
 assert.equal(await page.getByRole("heading",{name:"תיק ראשי",exact:true}).count(),0);
 assert.equal(await page.locator("#versions").getByRole("checkbox").count(),0);
 assert.equal(await calendar.getByLabel(/מזהי משתתפים לבדיקה/).inputValue(),"");
 assert.deepEqual(errors,[]);console.log("Connected cascade browser fixture passed");
}finally{release?.();await browser.close();}
