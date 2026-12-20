import test from "node:test";
import assert from "node:assert/strict";
import {rhythm,lunarPhase,moonPaths,moonNames,sunrise,sun} from "./rhythm.mjs";
test("local hour boundaries, fixed navigation target, distinct labels",()=>{
 for(const [hour,period,label] of [[0,"night","הלילה"],[4,"night","הלילה"],[5,"morning","היום"],[10,"morning","היום"],[11,"day","היום"],[16,"day","היום"],[17,"evening","הערב"],[21,"evening","הערב"],[22,"night","הלילה"],[23,"night","הלילה"]]){
  const r=rhythm(new Date(2026,11,20,hour));assert.equal(r.period,period);assert.equal(r.label,label);
  if(period==="morning")assert.equal(r.path,sunrise);if(period==="day")assert.equal(r.path,sun);
  if(period==="evening"||period==="night"){assert.equal(r.path,moonPaths[r.phase]);assert.equal(r.dashed,r.phase===0);}
 }
});
test("approximate eight phase sequence, wraps before and after epoch",()=>{
 const epoch=Date.UTC(2000,0,6,18,14),month=86400000*29.530588;
 assert.equal(moonPaths.length,8);assert.equal(moonNames.length,8);
 assert.equal(new Set(moonPaths).size,7);assert.notEqual(moonPaths[1],moonPaths[7]);
 for(let i=-8;i<=16;i++)assert.equal(lunarPhase(new Date(epoch+i*month/8)),(i%8+8)%8);
});
