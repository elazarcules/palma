import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {allocate} from "./allocation.mjs";
import {countDays} from "./days.mjs";
const golden=JSON.parse(readFileSync(new URL("./golden/v1.json",import.meta.url),"utf8"));
for(const c of golden.allocation)test(`CALC-12 golden: ${c.name}`,()=>{
 const r=allocate(c.input);assert.equal(r.ok,true,r.reason);
 assert.deepEqual(Object.fromEntries(r.lines.map(l=>[l.id,l.amount])),c.expected.amounts);
 assert.deepEqual([...r.extraTo],c.expected.extraTo);
 assert.equal(r.lines.reduce((n,l)=>n+BigInt(l.amount),0n),BigInt(c.input.total));
});
for(const c of golden.days)test(`CALC-35 golden: ${c.name}`,()=>{
 const r=countDays(c.input);assert.equal(r.ok,true,r.reason);
 assert.deepEqual({elapsed:r.elapsed,counted:r.counted,skipped:r.skipped.map(s=>s.date)},c.expected);
 assert.equal(r.legalDeadline,false);
});
const two=[{id:"a",weight:1},{id:"b",weight:1}];
const denied=(name,fn,input,reason)=>test(name,()=>{const r=fn(input);assert.equal(r.ok,false);assert.equal(r.reason,reason);assert.ok(!("lines" in r)&&!("counted" in r));});
denied("fractional agorot rejected",allocate,{total:10.5,mode:"parts",people:two},"invalid-total");
denied("negative total rejected",allocate,{total:-1,mode:"parts",people:two},"invalid-total");
denied("text amount is not coerced",allocate,{total:"100",mode:"parts",people:two},"invalid-total");
denied("percentages that miss 100 rejected",allocate,{total:100,mode:"percent",people:[{id:"a",weight:5000},{id:"b",weight:4999}]},"percent-not-100");
denied("fixed amounts above the total rejected",allocate,{total:100,mode:"parts",people:[{id:"a",fixed:101},{id:"b",weight:1}]},"fixed-exceeds-total");
denied("money nobody receives rejected",allocate,{total:100,mode:"parts",people:[{id:"a",fixed:99}]},"unallocated-remainder");
denied("all-zero weights rejected",allocate,{total:100,mode:"parts",people:[{id:"a",weight:0}]},"zero-weights");
denied("same person twice rejected",allocate,{total:100,mode:"parts",people:[two[0],two[0]]},"duplicate-id");
denied("fixed and weight together rejected",allocate,{total:100,mode:"parts",people:[{id:"a",weight:1,fixed:1}]},"fixed-or-weight");
denied("missing input rejected",allocate,undefined,"invalid-total");
const span={from:"2026-12-01",to:"2026-12-31",countFirst:false,countLast:true};
test("counting the first or last day must be chosen",()=>{
 for(const k of ["countFirst","countLast"]){const r=countDays({...span,[k]:undefined});assert.equal(r.reason,"choice-required");assert.equal(r.at,k);}
});
denied("impossible date rejected",countDays,{...span,from:"2026-02-30"},"invalid-date");
denied("reversed dates rejected",countDays,{...span,to:"2026-11-30"},"end-before-start");
denied("a skipped range needs a reason",countDays,{...span,skip:{ranges:[{from:"2026-12-02",to:"2026-12-03"}]}},"invalid-ranges");
test("every skipped day carries its reason",()=>{
 const r=countDays({...span,skip:{weekdays:[6],ranges:[{from:"2026-12-05",to:"2026-12-06",reason:"synthetic"}]}});
 assert.deepEqual(r.skipped.slice(0,3).map(s=>[s.date,s.reason]),[["2026-12-05","synthetic"],["2026-12-06","synthetic"],["2026-12-12","weekday-6"]]);
});
test("results are frozen and inputs unchanged",()=>{
 const input={total:100,mode:"parts",people:structuredClone(two)},copy=structuredClone(input),r=allocate(input);
 assert.deepEqual(input,copy);assert.throws(()=>{r.lines[0].amount=0;},TypeError);
});
