// Run against a disposable LOCAL Supabase stack only. Uses captured public responses, not the network.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {collect,rpc} from "../workers/rates/fetch.mjs";
const info=execFileSync("supabase",["status","-o","env"],{encoding:"utf8"});
function val(k){const match=info.match(new RegExp("^"+k+"=(.*)$","m"));if(!match)throw Error("Missing local key "+k);return match[1].trim().replace(/^"|"$/g,"");}
const anon=val("ANON_KEY"),admin=val("SERVICE_ROLE_KEY"),origin="http://127.0.0.1:54321";
const file=n=>readFileSync(new URL(`../workers/rates/fixtures/${n}`,import.meta.url),"utf8");
let cbsDown=false;
async function get(url){
 const csv=b=>new Response(b,{headers:{"content-type":"text/csv"}}),json=b=>new Response(b,{headers:{"content-type":"application/json"}});
 if(url.includes("api.cbs.gov.il"))return cbsDown?new Response("",{status:503}):json(file("cbs-cpi.json"));
 if(url.includes("data.gov.il"))return json(file("accountant-general.json"));
 if(url.includes("/BR/"))return csv(file("boi-interest.csv"));
 return csv(url.includes("USD")?file("boi-usd.csv"):file("boi-usd.csv").replaceAll("USD","EUR"));
}
const send=rpc(origin,admin),options={get,wait:0};
const counts=r=>r.map(x=>[x.feed,x.ok,x.added,x.review,x.unchanged]);
assert.deepEqual(counts(await collect(send,options)),[["boi-usd",true,6,0,0],["boi-eur",true,6,0,0],["boi-interest",true,11,0,0],["cbs-cpi",true,3,0,0],["accountant-general",true,3,0,0]]);
const both=await Promise.all([collect(send,options),collect(send,options)]);
for(const r of both.flat()){assert.equal(r.ok,true);assert.equal(r.added+r.review,0);}
cbsDown=true;
const down=await collect(send,options);assert.deepEqual(down.filter(r=>!r.ok),[{feed:"cbs-cpi",ok:false,code:"http-503"}]);
const health=await send("palma_calc_rates_health",{}),cbs=health.find(h=>h.feed==="cbs-cpi");
assert.equal(health.length,5);assert.equal(cbs.failures,1);assert.equal(cbs.last_error,"http-503");assert.ok(cbs.last_success);
for(const name of ["palma_calc_rates_ingest","palma_calc_rates_failed","palma_calc_rates_health"])await assert.rejects(rpc(origin,anon)(name,name.endsWith("health")?{}:name.endsWith("failed")?{p_feed:"cbs-cpi",p_request:"aa000000-0000-4000-8000-000000000091",p_code:"x"}:{p_feed:"cbs-cpi",p_request:"aa000000-0000-4000-8000-000000000092",p_sha256:"a".repeat(64),p_items:[{series:"cbs.cpi.base-2024",date:"2026-01-01",value:"100"}]}));
console.log("Rate intake HTTP smoke: load, repeat, concurrent runs, outage record and client denial");
