import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {addMonths,shekelInterest} from "./interest.mjs";
import {formatDay,parseDay} from "./exact.mjs";
const golden=JSON.parse(readFileSync(new URL("./golden/interest-v1.json",import.meta.url),"utf8"));
const sum=(r,f)=>r.events.filter(e=>e.type==="payment").reduce((n,e)=>n+e[f],0);
for(const c of golden.interest)test(`golden: ${c.name}`,()=>{
 const copy=structuredClone(c.input),r=shekelInterest(c.input);assert.equal(r.ok,true,r.reason);
 assert.deepEqual({...r.balance,overpaid:r.overpaid},c.expected);
 assert.deepEqual(c.input,copy);assert.throws(()=>{r.balance.total=0;},TypeError);
 // Every payment is fully explained by its parts.
 for(const e of r.events.filter(x=>x.type==="payment"))assert.equal(e.lateFees+e.interest+e.principal+e.overpaid,e.amount);
 // CALC-03: principal moves only by opening, joins and payments.
 const old=c.input.opening,joined=r.events.filter(e=>e.type==="join").reduce((n,e)=>n+e.amount,0)+(r.events.find(e=>e.type==="opening")?.joined?old.oldLawAmount:0);
 assert.equal(c.input.principal+joined-sum(r,"principal"),r.balance.principal);
});
const flat=(value,state="published")=>[{from:"2025-01-01",to:"2034-12-31",value,state}];
const base={principal:10000000,interestFrom:"2026-01-01",dueDate:"2026-01-01",until:"2027-01-01",lateFees:true,shekelRates:flat("5"),lateFeeRates:flat("4")};
const paid={...base,payments:[{id:"p1",date:"2026-08-15",amount:100}],allocation:{kind:"order",order:["interest","lateFees","principal"]},lateFeeBase:"after-payments"};
test("a simple year can be checked by hand",()=>{
 // 100,000 at 5% for 365 days = 5,000. Four late fees of 1% = 4,000.
 const r=shekelInterest(base);assert.deepEqual([r.balance.principal,r.balance.interest,r.balance.lateFees,r.balance.total],[10500000,0,400000,10900000]);
});
const no=(name,change,reason,at)=>test(name,()=>{const r=shekelInterest({...base,...change});assert.equal(r.ok,false);assert.equal(r.reason,reason);if(at)assert.equal(r.at,at);assert.ok(!("balance" in r));});
no("CALC-38 late fees must be chosen",{lateFees:undefined},"choice-required","lateFees");
no("CALC-38 a payment needs an allocation",{...paid,allocation:undefined},"choice-required","allocation");
no("CALC-38 an incomplete allocation order is refused",{...paid,allocation:{kind:"order",order:["interest","principal"]}},"choice-required","allocation");
no("CALC-38 a repeated allocation part is refused",{...paid,allocation:{kind:"order",order:["interest","interest","principal"]}},"choice-required","allocation");
no("CALC-38 a payment needs a late fee base",{...paid,lateFeeBase:undefined},"choice-required","lateFeeBase");
const old={interestFrom:"2023-06-01",dueDate:"2023-06-01"};
no("CALC-33 an old debt needs its amount under the old law",old,"old-law-amount-required","opening");
no("CALC-38 an old late debt needs a decision on the old interest",{...old,opening:{oldLawAmount:1}},"choice-required","opening.joinsPrincipal");
no("CALC-33 the law decides when the due date is later",{interestFrom:"2024-06-01",dueDate:"2025-03-01",opening:{oldLawAmount:1,joinsPrincipal:false}},"law-joins-old-interest");
no("an opening amount is refused for a new debt",{opening:{oldLawAmount:1}},"opening-not-allowed");
no("CALC-05 a missing rate stops the calculation and names the day",{shekelRates:[{from:"2026-01-01",to:"2026-06-30",value:"5",state:"published"}]},"missing-rate","2026-07-01");
no("CALC-05 a missing row has no value",{shekelRates:[{from:"2026-01-01",to:"2027-01-01",value:null,state:"missing"}]},"missing-rate","2026-01-01");
no("CALC-05 a missing late fee rate stops too",{lateFeeRates:[{from:"2026-01-01",to:"2026-05-01",value:"4",state:"published"}]},"missing-rate","2026-06-30");
no("overlapping rates refused",{shekelRates:[...flat("5"),{from:"2030-01-01",to:"2035-01-01",value:"5",state:"published"}]},"invalid-rates");
no("numeric rates are not coerced",{shekelRates:[{from:"2026-01-01",to:"2027-01-01",value:5,state:"published"}]},"invalid-rates");
no("a payment before the period refused",{...paid,payments:[{id:"p1",date:"2025-12-31",amount:1}]},"payment-outside-period","p1");
no("a repeated payment refused",{...paid,payments:[paid.payments[0],paid.payments[0]]},"invalid-payments","p1");
no("interest cannot start after the due date",{interestFrom:"2026-02-01"},"interest-after-due-date");
no("zero principal refused",{principal:0},"invalid-principal");
no("a debt that ended before the new law refused",{interestFrom:"2024-01-01",dueDate:"2024-01-01",until:"2024-12-31",opening:{oldLawAmount:0,joinsPrincipal:true}},"end-before-start");
test("CALC-17 a provisional rate makes the result not final and names the days",()=>{
 const r=shekelInterest({...base,until:"2027-01-04",shekelRates:[{from:"2026-01-01",to:"2026-12-31",value:"5",state:"published"},{from:"2027-01-01",to:"2027-01-04",value:"5",state:"provisional"}]});
 assert.equal(r.final,false);assert.deepEqual(r.provisional,[{kind:"shekel",from:"2027-01-01",to:"2027-01-03"}]);assert.deepEqual(r.warnings,["provisional-rate"]);
});
test("an overpaid debt stops growing",()=>{
 const r=shekelInterest({...paid,payments:[{id:"p1",date:"2026-02-01",amount:20000000}]});
 assert.equal(r.balance.total,0);assert.ok(r.overpaid>0);assert.ok(!r.events.some(e=>e.type==="late-fee"||(e.type==="accrual"&&e.date>="2026-02-01")));
});
test("months end on the last day when the day does not exist",()=>assert.equal(formatDay(addMonths(parseDay("2027-08-31"),6)),"2028-02-29"));
