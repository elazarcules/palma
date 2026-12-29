import test from "node:test";
import assert from "node:assert/strict";
import {createScheduleAdjustment} from "./schedule-adjustment.mjs";
const make=()=>createScheduleAdjustment({windowEnd:180,start:60,end:120,editable:true});
test("move keeps elapsed duration, clamps and snaps",()=>{
 const m=make();for(const n of [-1,0,13,80,200]){const s=m.propose(n);assert.equal(s.duration,60);assert.ok(s.start>=0&&s.end<=180);assert.equal(s.start%5,0);}
 assert.deepEqual([m.cancel().start,m.snapshot().end],[60,120]);
});
test("resize changes only selected edge; changing mode cancels proposal",()=>{
 const m=make();m.propose(30);assert.equal(m.setMode("resize_start").start,60);
 assert.deepEqual([m.propose(200).start,m.snapshot().end],[110,120]);
 assert.equal(m.setMode("resize_end").start,60);assert.equal(m.propose(0).end,70);
 assert.equal(m.propose(300).end,180);assert.equal(m.apply().changed,false);
 m.setMode("move");assert.equal(m.propose(0).duration,120);assert.equal(m.cancel().start,60);
});
test("supports elapsed 25-hour day but never event longer than 24 hours",()=>{
 const m=createScheduleAdjustment({windowEnd:1500,start:5,end:65,editable:true});
 m.setMode("resize_end");assert.equal(m.propose(1500).end,1445);m.apply();m.setMode("move");assert.equal(m.propose(100).end,1500);
});
test("rejects incompatible, unaligned or non-editable appointments",()=>{
 for(const p of [{kind:"deadline"},{editable:false},{start:61},{end:65},{windowEnd:1505},{windowEnd:100},{start:-5}])assert.throws(()=>createScheduleAdjustment({windowEnd:180,start:60,end:120,editable:true,...p}));
 assert.throws(()=>make().setMode("split"));assert.throws(()=>make().propose(NaN));
});
