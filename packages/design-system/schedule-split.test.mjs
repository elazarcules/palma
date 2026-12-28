import test from "node:test";
import assert from "node:assert/strict";
import {createScheduleSplit,scheduleClock} from "./schedule-split.mjs";
const make=()=>createScheduleSplit({start:600,end:660,boundary:630,editable:true});
test("redistribution conserves total, snaps and never changes outer endpoints",()=>{
 const s=make();assert.equal(s.propose(626).boundary,625);assert.deepEqual([s.snapshot().first,s.snapshot().second,s.snapshot().delta],[25,35,-5]);
 for(const n of [-100,0,610,615,635,650,900]){const v=s.propose(n);assert.equal(v.first+v.second,60);assert.ok(v.first>=10&&v.second>=10);assert.equal(v.start,600);assert.equal(v.end,660);}
});
test("cancel rolls back; apply becomes new baseline; repeated apply is harmless",()=>{
 const s=make();s.propose(640);assert.equal(s.cancel().boundary,630);s.propose(635);assert.equal(s.apply().committed,635);assert.equal(s.apply().changed,false);s.propose(625);assert.equal(s.cancel().boundary,635);
});
test("reject legal deadlines, read-only events and unsupported windows",()=>{
 for(const p of [{kind:"deadline"},{editable:false},{end:615},{boundary:632},{start:601},{step:0},{minimum:0},{end:1000}])assert.throws(()=>createScheduleSplit({start:600,end:660,boundary:630,editable:true,...p}));
 assert.throws(()=>make().propose(NaN));assert.equal(scheduleClock(0),"00:00");assert.equal(scheduleClock(1440),"24:00");
});
