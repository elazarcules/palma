import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch();
try{
 for(const width of [390,1440]){
 const p=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"}),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.route("**/split-fixture",r=>r.fulfill({contentType:"text/html",body:'<!doctype html><html dir="rtl"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/packages/design-system/schedule-split.css"><div id="host"></div></html>'}));
 await p.route("**/calendar-split.mjs",async r=>r.fulfill({contentType:"text/javascript",body:await readFile("apps/connected/calendar-split.mjs","utf8")}));
 await p.route("**/calendar-adjustment-review.mjs",async r=>r.fulfill({contentType:"text/javascript",body:await readFile("apps/connected/calendar-adjustment-review.mjs","utf8")}));
 await p.goto("http://127.0.0.1:4173/split-fixture");
 await p.evaluate(async()=>{
 const {mountConnectedSplit,splitPairs}=await import("/calendar-split.mjs");
 const day="2027-02-03",first="11111111-1111-4111-8111-111111111111",second="22222222-2222-4222-8222-222222222222";
 const a={id:first,title:"אירוע א",starts_at:day+"T09:00:00Z",ends_at:day+"T09:30:00Z",before_minutes:5,after_minutes:0},z={id:second,title:"אירוע ב",starts_at:a.ends_at,ends_at:day+"T10:00:00Z",before_minutes:0,after_minutes:5};
 const autumn="2027-10-31",fallA={...a,starts_at:"2027-10-30T22:15:00Z",ends_at:"2027-10-30T22:45:00Z"},fallB={...z,starts_at:fallA.ends_at,ends_at:"2027-10-30T23:45:00Z"};
 window.eligible=[splitPairs([a,z],day).length,splitPairs([a,{...z,before_minutes:1}],day).length,splitPairs([a,{...z,ends_at:day+"T14:00:00Z"}],day).length,splitPairs([fallA,fallB],autumn).map(x=>[x.start,x.boundary,x.end])];
 window.calls=[];window.reloads=[];let fail=true,conflict=true;
 window.control=mountConnectedSplit(document.querySelector("#host"),{workspace:"fixture",items:[a,z],day,current:()=>true,onReload:m=>window.reloads.push(m),api:async(path,p)=>{
 window.calls.push([path,structuredClone(p)]);
 if(path.endsWith("preview")){const count=conflict?1:0;conflict=false;return {coverage:"own_workspace_calendar_only",first,second,start:a.starts_at,end:z.ends_at,currentBoundary:a.ends_at,boundary:p.boundary,conflicts:count,revision:"a".repeat(64)};}
 if(fail){fail=false;throw Error("lost response");}return {status:"applied",first,second,boundary:p.boundary,replayed:true};
 }});
 });
 assert.deepEqual(await p.evaluate(()=>window.eligible),[1,0,0,[[0,30,90]]]);
 await p.getByRole("button",{name:"אירוע א / אירוע ב"}).click();
 assert.equal(await p.locator(".palma-split-marker").textContent(),"11:30");
 assert.match(await p.getByRole("slider").getAttribute("aria-valuetext"),/11:30 UTC\+02:00/);
 await p.getByRole("button",{name:"דחיית הגבול בחמש דקות"}).click();
 assert.equal(await p.locator(".palma-split-marker").textContent(),"11:35");
 await p.getByRole("button",{name:"בדיקת השינוי"}).click();
 await p.getByText("נמצאה התנגשות. לא ניתן לשמור שינוי זה.",{exact:true}).waitFor();
 assert.equal(await p.getByRole("button",{name:"אישור שמירת שני האירועים"}).count(),0);
 await p.getByRole("button",{name:"בדיקת השינוי"}).click();
 await p.getByRole("button",{name:"אישור שמירת שני האירועים"}).click();
 await p.getByRole("button",{name:"בדיקת אותה שמירה מחדש"}).click();
 await p.getByText("פעולת השמירה אומתה. יש לטעון את היומן מחדש.",{exact:true}).waitFor();
 const data=await p.evaluate(()=>({calls:window.calls,reloads:window.reloads}));
 assert.equal(data.calls.length,4);assert.deepEqual(data.calls[2],data.calls[3]);assert.equal(data.calls[2][1].boundary,"2027-02-03T09:35:00.000Z");assert.equal(data.calls[2][1].confirmed,true);assert.equal(data.reloads.length,1);
 await p.evaluate(()=>window.control.dispose());assert.equal(await p.locator("#host").textContent(),"");assert.deepEqual(errors,[]);await p.close();
 }
 console.log("Connected schedule split: eligibility, conflict, confirmation and exact retry at two widths.");
}finally{await browser.close();}
