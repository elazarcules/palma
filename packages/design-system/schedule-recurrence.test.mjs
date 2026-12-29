import test from "node:test";
import assert from "node:assert/strict";
import {previewRecurrence,recurrenceScope} from "./schedule-recurrence.mjs";
const seriesId="11111111-1111-4111-8111-111111111111";
const rule={seriesId,startDate:"2027-03-25",untilDate:"2027-03-27",time:"09:30",durationMinutes:60,frequency:"daily",interval:1,fold:"review"};
test("local morning remains local across spring DST; duration is elapsed",()=>{
 const p=previewRecurrence(rule);
 assert.equal(p.ready,true);
 assert.deepEqual(p.slots.map(s=>s.start),["2027-03-25T07:30:00.000Z","2027-03-26T06:30:00.000Z","2027-03-27T06:30:00.000Z"]);
 assert.ok(p.slots.every(s=>Date.parse(s.end)-Date.parse(s.start)===3600000));
});
test("missing hour is explicit and blocks readiness, never silently shifted",()=>{
 const p=previewRecurrence({...rule,time:"02:30"});
 assert.equal(p.ready,false);assert.equal(p.slots[1].status,"gap");assert.equal(p.slots[1].start,null);assert.equal(p.slots[1].end,null);
 assert.equal(p.slots[1].key,seriesId+"/2027-03-26");
});
test("repeated hour requires explicit policy; stable nominal key",()=>{
 const r={...rule,startDate:"2027-10-31",untilDate:"2027-10-31",time:"01:30"};
 const a=previewRecurrence(r),b=previewRecurrence({...r,fold:"earlier"}),c=previewRecurrence({...r,fold:"later"});
 assert.equal(a.ready,false);assert.equal(a.slots[0].status,"fold");
 assert.deepEqual(a.slots[0].choices.map(x=>x.instant),["2027-10-30T22:30:00.000Z","2027-10-30T23:30:00.000Z"]);
 assert.equal(b.slots[0].start,a.slots[0].choices[0].instant);assert.equal(c.slots[0].start,a.slots[0].choices[1].instant);
 assert.equal(b.slots[0].key,c.slots[0].key);assert.equal(previewRecurrence({...r,time:"09:30"}).slots[0].key,c.slots[0].key);
});
test("weekly interval is anchored to Monday; selectable weekdays, bounded count",()=>{
 const p=previewRecurrence({...rule,startDate:"2027-02-03",untilDate:"2027-02-24",frequency:"weekly",weekdays:[1,3],interval:2,count:3});
 assert.deepEqual(p.slots.map(s=>s.nominalDate),["2027-02-03","2027-02-15","2027-02-17"]);assert.equal(p.ready,true);
 assert.deepEqual(recurrenceScope(p,p.slots[1].key,"one"),[p.slots[1].key]);
 assert.deepEqual(recurrenceScope(p,p.slots[1].key,"future"),p.slots.slice(1).map(s=>s.key));
 assert.deepEqual(recurrenceScope(p,p.slots[1].key,"all"),p.slots.map(s=>s.key));
 assert.throws(()=>recurrenceScope(p,"unknown","all"));
});
test("monthly dates do not roll over; skipped months and unsatisfied count visible",()=>{
 const r={...rule,startDate:"2027-01-31",untilDate:"2027-04-30",frequency:"monthly",count:3};
 const p=previewRecurrence(r);
 assert.deepEqual(p.slots.map(s=>s.nominalDate),["2027-01-31","2027-03-31"]);assert.deepEqual(p.skippedMonths,["2027-02","2027-04"]);
 assert.equal(p.countReached,false);assert.equal(p.ready,false);
});
test("finite scope and malformed or unsupported rules rejected",()=>{
 for(const x of [{seriesId:"x"},{startDate:"2027-02-30"},{untilDate:"2028-03-26"},{untilDate:"2027-03-24"},{time:"24:00"},{interval:0},{durationMinutes:9},{fold:"auto"},{count:0},{weekdays:[4]},{frequency:"weekly",weekdays:[1,1]},{frequency:"weekly",weekdays:[1]}])assert.throws(()=>previewRecurrence({...rule,...x}));
});
