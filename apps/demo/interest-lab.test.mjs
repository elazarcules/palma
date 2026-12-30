import test from "node:test";
import assert from "node:assert/strict";
import {shekelInterest} from "../../packages/calculators/interest.mjs";
import * as M from "./interest-lab-model.mjs";
const full=x=>({...M.emptyForm("2026-12-30"),...structuredClone(x)});
test("money text is exact or refused",()=>{
 for(const [s,v] of [["100,000",10000000],["100000.5",10000050],["₪ 1,234.56",123456],["0",0]])assert.equal(M.parseMoney(s),v,s);
 for(const s of ["1,5","1.234","12,34","-5","abc","","1e5"])assert.equal(M.parseMoney(s),null,s);
 assert.equal(M.money(123456789),"1,234,567.89");assert.equal(M.money(5),"0.05");
});
test("CALC-38 an empty form selects nothing and lists what is missing",()=>{
 const f=M.emptyForm("2026-12-30");assert.deepEqual([f.lateFees,f.joins,f.allocation,f.base],[null,null,null,null]);
 assert.deepEqual(M.missing(f).map(x=>x.field),["principal","interestFrom","dueDate","lateFees"]);
});
test("CALC-38 every open choice of the examples is required",()=>{
 const p=full(M.EXAMPLES.payment);assert.deepEqual(M.missing(p),[]);
 assert.deepEqual(M.missing({...p,allocation:null,base:null}).map(x=>x.field),["allocation","base"]);
 // An order that needs late fees is not valid when late fees are off.
 assert.deepEqual(M.missing({...p,lateFees:false}).map(x=>x.field),["allocation"]);
 assert.deepEqual(M.missing({...full(M.EXAMPLES.old),joins:null}).map(x=>x.field),["joins"]);
});
for(const [name,x] of Object.entries(M.EXAMPLES))test("example calculates: "+name,()=>{
 const f=full(x);assert.deepEqual(M.errors(f),[]);const r=shekelInterest(M.toInput(f));assert.equal(r.ok,true);assert.equal(M.steps(r).length,r.events.length);
 for(const a of M.alternatives(f,shekelInterest)){assert.equal(a.options.filter(o=>o.on).length,1);assert.equal(a.options.find(o=>o.on).total,r.balance.total);assert.ok(a.options.every(o=>o.total!==null));}
 // Rounded stretches stay within one agora each of the interest that the engine posted.
 const shown=r.events.filter(e=>e.type==="accrual"),posted=r.events.filter(e=>e.type==="join").reduce((n,e)=>n+e.amount,0)+r.events.filter(e=>e.type==="payment").reduce((n,e)=>n+e.interest,0)+r.balance.interest;
 if(name!=="old")assert.ok(Math.abs(shown.reduce((n,e)=>n+M.stretch(e),0)-posted)<=shown.length);
});
test("every form that passes the checks is accepted by the engine",()=>{
 const days=["2023-05-01","2024-12-31","2025-01-01","2025-06-30","2026-02-28","2026-12-30","2027-02-01","2027-04-01","2027-04-02"];let ok=0;
 for(const interestFrom of days)for(const dueDate of days)for(const until of days)for(const date of [null,...days])for(const lateFees of [true,false]){
  const f=full({principal:"1000",interestFrom,dueDate,until,lateFees,oldAmount:"10",joins:false,payments:date?[{id:"p1",date,amount:"5000"}]:[],allocation:"principal-first",base:"after-payments"});
  if(M.errors(f).length||M.missing(f).length)continue;
  const r=shekelInterest(M.toInput(f));assert.equal(r.ok,true,JSON.stringify([f,r]));ok++;
 }
 assert.ok(ok>200);
});
test("CALC-17 a quarter without a published rate is provisional",()=>{
 const f=full({...M.EXAMPLES.simple,until:"2027-01-05"});const r=shekelInterest(M.toInput(f));assert.equal(r.final,false);assert.match(M.summary(f,r),/זמנית/);
});
