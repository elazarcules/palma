import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {FEEDS,parseCsv} from "./sources.mjs";
import {collect,read,rpc} from "./fetch.mjs";
const file=n=>readFileSync(new URL(`./fixtures/${n}`,import.meta.url),"utf8");
const feed=id=>FEEDS.find(f=>f.id===id);
const usd=file("boi-usd.csv"),cpi=file("cbs-cpi.json"),ag=file("accountant-general.json");
const code=(id,text,want)=>assert.throws(()=>feed(id).parse(text),e=>e.code===want,want);
const edit=(text,fn)=>{const d=JSON.parse(text);fn(d);return JSON.stringify(d);};
const reply=(body,type="text/csv;charset=UTF-8",status=200)=>new Response(body,{status,headers:{"content-type":type}});
const fast={wait:0,now:new Date("2026-12-30T12:00:00Z")};
// Fixtures are unedited public responses captured on 2026-12-30.
test("reads the real Bank of Israel responses",()=>{
 const r=feed("boi-usd").parse(usd);assert.equal(r.length,6);assert.deepEqual(r.at(-1),{series:"boi.usd-ils",date:"2026-12-29",value:"3.321"});
 assert.deepEqual(feed("boi-interest").parse(file("boi-interest.csv")).at(-1),{series:"boi.interest",date:"2026-12-30",value:"3.25"});
});
test("reads the real index and keeps its base year",()=>assert.deepEqual(feed("cbs-cpi").parse(cpi)[0],{series:"cbs.cpi.base-2024",date:"2026-11-01",value:"105"}));
test("reads the real quarterly rates month first",()=>assert.deepEqual(feed("accountant-general").parse(ag),[
 {series:"ag.shekel-interest",date:"2026-10-01",value:"5.36"},{series:"ag.linked-interest",date:"2026-10-01",value:"3.82"},{series:"ag.late-fee",date:"2026-10-01",value:"4.68"}]));
test("a date one day before the quarter becomes the quarter start",()=>assert.equal(feed("accountant-general").parse(ag.replaceAll("10/1/2026","12/31/2026"))[0].date,"2027-01-01"));
test("a new index base is a different series",()=>assert.equal(feed("cbs-cpi").parse(cpi.replaceAll("Average 2024","Average 2026"))[0].series,"cbs.cpi.base-2026"));
test("a changed source stops instead of guessing",()=>{
 code("accountant-general",ag.replaceAll("10/1/2026","15/1/2026"),"invalid-date");
 code("accountant-general",ag.replaceAll("10/1/2026","10/2/2026"),"not-a-quarter");
 code("accountant-general",edit(ag,d=>d.result.records.find(r=>r.interestname==="דמי פיגורים").annual=null),"invalid-value");
 code("accountant-general",edit(ag,d=>d.result.records.find(r=>r.interestname==="דמי פיגורים").interestname="אחר"),"missing-or-repeated-rate");
 code("accountant-general",edit(ag,d=>d.result.records.pop()),"unexpected-shape");
 code("cbs-cpi",cpi.replaceAll("Average 2024","2024"),"unknown-base");code("cbs-cpi",cpi.replace('"code":120010','"code":120011'),"unexpected-shape");
 code("cbs-cpi",cpi.replace('"month":10,','"month":11,'),"duplicate-period");code("cbs-cpi","<html>","invalid-json");
 code("boi-usd",usd.replace("OBS_VALUE","VALUE"),"unexpected-columns");code("boi-usd",usd.replace("3.327","-3.327"),"invalid-value");
 code("boi-usd",usd.replaceAll(",OF00,",",OF01,"),"unexpected-series");code("boi-usd",usd.split("\n")[0]+"\n","no-observations");code("boi-usd",usd.replace("2026-12-21","2026-12-32"),"invalid-date");
});
test("quoted commas stay inside one cell",()=>assert.deepEqual(parseCsv('a,b\n"x, ""y""",2\n'),[["a","b"],['x, "y"',"2"]]));
test("temporary faults are retried and then succeed",async()=>{
 let n=0;const r=await read(feed("boi-usd"),{...fast,get:async()=>++n<3?reply("",undefined,503):reply(usd)});assert.equal(n,3);assert.equal(r.items.length,6);assert.match(r.sha256,/^[a-f0-9]{64}$/);
});
test("permanent faults are not retried",async()=>{
 for(const [get,want] of [[()=>reply("x",undefined,404),"http-404"],[()=>reply(usd,"text/html"),"unexpected-type"],[()=>reply("x".repeat(1_000_001)),"too-large"],[()=>reply(new Uint8Array([255,254])),"unreadable"]]){
  let n=0;await assert.rejects(read(feed("boi-usd"),{...fast,get:async()=>{n++;return get();}}),e=>e.code===want);assert.equal(n,1);}
});
test("one failed feed is recorded and does not stop the others",async()=>{
 const sent=[];const get=async u=>u.includes("cbs")?reply("",undefined,503):u.includes("data.gov.il")?reply(ag,"application/json"):u.includes("BR/")?reply(file("boi-interest.csv")):u.includes("USD")?reply(usd):reply(usd.replaceAll("USD","EUR"));
 const report=await collect(async(name,p)=>{sent.push([name,p.p_feed,p.p_code]);return{added:1};},{...fast,get});
 assert.deepEqual(report.map(r=>[r.feed,r.ok]),[["boi-usd",true],["boi-eur",true],["boi-interest",true],["cbs-cpi",false],["accountant-general",true]]);
 assert.deepEqual(sent[3],["palma_calc_rates_failed","cbs-cpi","http-503"]);
});
test("a refused batch is reported, never as success",async()=>{
 const report=await collect(async n=>{if(n.endsWith("ingest"))throw Error("x");},{...fast,feeds:[feed("boi-usd")],get:async()=>reply(usd)});assert.equal(report[0].ok,false);
});
test("the service key is sent to the local stack only",()=>{
 for(const u of ["https://example.com","http://127.0.0.1.example.com","https://127.0.0.1"])assert.throws(()=>rpc(u,"k"));
});
