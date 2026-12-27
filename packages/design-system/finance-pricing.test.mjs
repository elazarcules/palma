import test from "node:test";
import assert from "node:assert/strict";
import {resolveDemoRate,hourlyDemo,previewDemoAgreement} from "./finance-pricing.mjs";
import {previewDemoCredit} from "./finance-correction-reference.mjs";
const ctx={entity:"office-a",agreement:"contract-a",card:"standard",on:"2026-12-27",currency:"ILS",regime:"ordinary-synthetic",person:"lawyer-a",role:"partner",allowedLevels:["agreement","person","role","default"]};
const rate=(id,level,key,from,until,rate,entity="office-a",version=1)=>({id,level,key,from,until,rate,entity,version,card:"standard",currency:"ILS"});
test("dated scoped rate precedence, immutable snapshot, ambiguity and missing approval",()=>{
 const rows=[rate("old","person","lawyer-a","2026-01-01","2027-01-01",60000),rate("new","person","lawyer-a","2027-01-01",null,65000,"office-a",2),rate("role","role","partner","2026-01-01",null,90000),rate("other","agreement","contract-a","2026-01-01",null,100,"office-b")];
 const old=resolveDemoRate(rows,ctx);assert.equal(old.rate,60000);assert.ok(Object.isFrozen(old));
 assert.equal(resolveDemoRate(rows,{...ctx,on:"2027-01-01"}).rate,65000);
 rows[0].rate=70000;assert.equal(old.rate,60000);
 assert.equal(resolveDemoRate([...rows,rate("dup","person","lawyer-a","2026-01-01",null,50000)],ctx).reason,"ambiguous-rate");
 assert.equal(resolveDemoRate(rows,{...ctx,allowedLevels:["agreement"]}).reason,"missing-rate");
 assert.equal(resolveDemoRate(rows,{...ctx,regime:"regulated"}).reason,"regulatory-review");
 assert.equal(resolveDemoRate(rows,{...ctx,on:"2026-02-30"}).reason,"invalid-context");
});
test("hourly rounding retains actual time and exact agorot",()=>{
 const r=hourlyDemo({minutes:17,rate:60000,unit:6,rounding:"up"});assert.equal(r.actualMinutes,17);assert.equal(r.billableMinutes,18);assert.equal(r.amount,18000);
 assert.equal(hourlyDemo({minutes:17,rate:60000,unit:6,rounding:"down"}).amount,12000);
 assert.equal(hourlyDemo({minutes:1,rate:100,unit:1}).amount,2);
 assert.equal(hourlyDemo({minutes:-1,rate:60000}).ok,false);
});
test("composite models, cap, evidence and cross-component duplicate prevention",()=>{
 const components=[{id:"base",kind:"fixed",amount:500000,sources:["milestone"]},{id:"bonus",kind:"success",base:15000000,basisPoints:1000,eventConfirmed:true,sources:["recovery"]},{id:"free",kind:"pro-bono",sources:["free-work"]}];
 const input={regime:"ordinary-synthetic",components,cap:1800000};const r=previewDemoAgreement(input);
 assert.equal(r.subtotal,2000000);assert.equal(r.total,1800000);assert.equal(r.capReduction,200000);assert.equal(r.postable,false);
 assert.equal(previewDemoAgreement({...input,regime:"criminal"}).reason,"regulatory-review");
 assert.equal(previewDemoAgreement({...input,components:[components[0],{...components[1],eventConfirmed:false}]}).reason,"unconfirmed-success");
 assert.equal(previewDemoAgreement({...input,components:[components[0],{...components[1],sources:["milestone"]}]}).reason,"duplicate-or-invalid-source");
 const ret=previewDemoAgreement({regime:"ordinary-synthetic",components:[{id:"monthly",kind:"retainer",amount:500000,includedMinutes:600,usedMinutes:720,overageRate:60000,sources:["period"]}]});assert.equal(ret.total,620000);
});
const original={mode:"synthetic-only",entity:"office-a",id:"invoice-a",revision:3,kind:"invoice-receipt",issuance:"issued-fixture",outcome:"known",period:"open-fixture",currency:"ILS",paid:118000,refunded:0,lines:[{id:"line-a",gross:118000,credited:0}]};
const command={entity:"office-a",revision:3,lines:[{id:"line-a",amount:23600}]};
test("credit is not a refund; separate receipt review, line cap, original remains unchanged",()=>{
 const before=structuredClone(original);const r=previewDemoCredit(original,command);assert.equal(r.customerCredit,23600);assert.equal(r.receivable,0);assert.equal(r.remainingCreditable,94400);assert.equal(r.refundExecuted,false);assert.equal(r.receiptReviewRequired,true);assert.equal(r.postable,false);assert.deepEqual(original,before);
 assert.equal(previewDemoCredit({...original,kind:"invoice",paid:0},command).receivable,94400);
 assert.equal(previewDemoCredit({...original,lines:[{id:"line-a",gross:118000,credited:100000}]},command).reason,"overcredit");
 assert.equal(previewDemoCredit({...original,period:"locked"},command).reason,"review-required");
 assert.equal(previewDemoCredit({...original,outcome:"unknown"},command).reason,"review-required");
 assert.equal(previewDemoCredit(original,{...command,entity:"office-b"}).reason,"scope-or-revision");
 assert.equal(previewDemoCredit(original,{...command,revision:2}).reason,"scope-or-revision");
 assert.equal(previewDemoCredit(original,{...command,lines:[{id:"line-a",amount:118001}]}).reason,"overcredit");
});
