import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch();
try{
 for(const width of [390,1440]){
 const p=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"}),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.route("**/adjust-fixture",r=>r.fulfill({contentType:"text/html",body:'<!doctype html><html dir="rtl"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/packages/design-system/tokens.css"><link rel="stylesheet" href="/packages/design-system/components.css"><link rel="stylesheet" href="/packages/design-system/schedule-split.css"><div id="host"></div></html>'}));
 for(const name of ["calendar","calendar-split","calendar-adjustment","calendar-adjustment-review"])await p.route("**/"+name+".mjs",async r=>r.fulfill({contentType:"text/javascript",body:await readFile("apps/connected/"+name+".mjs","utf8")}));
 await p.goto("http://127.0.0.1:4173/adjust-fixture");
 await p.evaluate(async()=>{
 const {mountCalendar}=await import("/calendar.mjs"),{adjustmentOptions}=await import("/calendar-adjustment.mjs");
 const day="2027-02-03",first="11111111-1111-4111-8111-111111111111",second="22222222-2222-4222-8222-222222222222";
 const a={id:first,title:"אירוע א",starts_at:day+"T09:00:00Z",ends_at:day+"T09:30:00Z",before_minutes:5,after_minutes:0},z={id:second,title:"אירוע ב",starts_at:a.ends_at,ends_at:day+"T10:00:00Z",before_minutes:0,after_minutes:5};
 window.eligible=[adjustmentOptions([a,z],day).length,adjustmentOptions([{...a,starts_at:day+"T09:01:00Z"}],day).length,adjustmentOptions([{...a,starts_at:"2027-02-02T21:30:00Z"}],day).length,adjustmentOptions([{...a,starts_at:"2027-10-30T22:30:00Z",ends_at:"2027-10-30T23:30:00Z"}],"2027-10-31").map(x=>[x.windowEnd,x.end-x.start])];
 window.calls=[];let conflict=true,fail=true,stale=false;
 window.dispose=mountCalendar(document.querySelector("#host"),{workspace:"fixture",current:()=>true,api:async(path,p)=>{
 window.calls.push([path,structuredClone(p)]);
 if(path==="/api/calendar-list")return {items:[a,z],truncated:false,coverage:"own_workspace_calendar_only"};
 if(path==="/api/calendar-adjust-preview"){const count=conflict?1:0;conflict=false;return {coverage:"own_workspace_calendar_only",event:first,mode:p.mode,start:p.start,end:p.end,currentStart:a.starts_at,currentEnd:a.ends_at,before:5,after:0,conflicts:count,revision:"a".repeat(64)};}
 if(path==="/api/calendar-adjust-apply"){if(fail){fail=false;throw Error("lost response");}if(stale)return {status:"stale"};return {status:"applied",event:first,mode:p.mode,start:p.start,end:p.end,replayed:true};}
 throw Error("Unexpected request "+path);
 }});
 window.makeStale=()=>{stale=true;};
 });
 assert.deepEqual(await p.evaluate(()=>window.eligible),[2,0,0,[[1500,60]]]);
 await p.locator("#host > details > summary").click();
 const date=p.getByLabel("יום לתצוגה (שעון ירושלים)",{exact:true});await date.fill("2027-02-03");await p.getByRole("button",{name:"טען יומן ליום הנבחר"}).click();
 const select=p.getByRole("button",{name:"אירוע א (11:00 UTC+02:00)",exact:true});
 await select.click();
 const editor=p.locator(".palma-schedule-adjustment"),slider=editor.getByRole("slider"),check=editor.getByRole("button",{name:"בדיקת השינוי",exact:true});
 await slider.focus();await slider.press("ArrowRight");assert.match(await slider.getAttribute("aria-valuetext"),/11:05 UTC\+02:00, 30 דקות/);
 await check.click();await p.getByText("נמצאה התנגשות. לא ניתן לשמור שינוי זה.",{exact:true}).waitFor();
 assert.equal(await p.getByRole("button",{name:"אישור שמירת האירוע",exact:true}).count(),0);
 await editor.getByRole("button",{name:"שינוי שעת סיום",exact:true}).click();await slider.focus();await slider.press("ArrowRight");await check.click();
 const confirm=p.getByRole("button",{name:"אישור שמירת האירוע",exact:true});await confirm.waitFor();
 // No mutation before explicit confirmation; other calendar editor and date switch cannot act.
 const count=()=>p.evaluate(()=>window.calls.filter(x=>x[0]==="/api/calendar-adjust-apply").length);
 assert.equal(await count(),0);
 await p.getByRole("button",{name:"אירוע א / אירוע ב",exact:true}).click();assert.equal(await p.locator(".palma-schedule-split:not(.palma-schedule-adjustment)").count(),0);
 await date.fill("2027-02-04");assert.equal(await date.inputValue(),"2027-02-03");
 await confirm.click();await p.getByRole("button",{name:"בדיקת אותה שמירה מחדש",exact:true}).click();
 await p.getByText("פעולת השינוי אומתה. טוען את היומן מחדש.",{exact:true}).waitFor();await select.waitFor();
 const writes=await p.evaluate(()=>window.calls.filter(x=>x[0]==="/api/calendar-adjust-apply"));
 assert.equal(writes.length,2);assert.deepEqual(writes[0],writes[1]);assert.equal(writes[0][1].start,"2027-02-03T09:00:00.000Z");assert.equal(writes[0][1].end,"2027-02-03T09:35:00.000Z");assert.equal(writes[0][1].mode,"resize_end");assert.equal(writes[0][1].confirmed,true);
 await p.evaluate(()=>window.makeStale());await select.click();await slider.focus();await slider.press("ArrowRight");await check.click();await confirm.click();
 await p.getByText("לא הוחל שינוי בבקשה זו. טוען את היומן מחדש.",{exact:true}).waitFor();
 await p.evaluate(()=>window.dispose());assert.equal(await p.locator("#host").textContent(),"");assert.deepEqual(errors,[]);await p.close();
 }
 console.log("Connected calendar adjustment: conflict, explicit confirmation, mutual exclusion, UTC payload, exact retry and stale reload.");
}finally{await browser.close();}
