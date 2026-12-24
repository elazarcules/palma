import test from "node:test";
import assert from "node:assert/strict";
import {BEHAVIOR_PROFILES,behaviorProfile,applyBehaviorProfile,parseSurfaceDuration,surfaceMode,logicalAnchor} from "./surface-behavior.mjs";
import {createSurfaceController} from "./surface-controller.mjs";
test("family contracts are immutable and financial/reading motion is bounded",()=>{
 assert.equal(behaviorProfile("reading").token,null);assert.equal(behaviorProfile("reading").gesture,false);
 assert.equal(behaviorProfile("finance").adapter,"context");assert.ok(behaviorProfile("finance").neighbor<behaviorProfile("card").neighbor);
 assert.ok(Object.values(BEHAVIOR_PROFILES).every(Object.isFrozen));
 assert.throws(()=>behaviorProfile("toString"));assert.throws(()=>behaviorProfile("finance",{neighbor:12,reason:"test"}));assert.throws(()=>behaviorProfile("card",{neighbor:2}));
 assert.equal(behaviorProfile("card",{neighbor:2,reason:"dense context"}).neighbor,2);
});
test("visual state transitions have no business state",()=>{
 assert.equal(surfaceMode("docked","toggle-dock"),"working");assert.equal(surfaceMode("working","toggle-expand"),"expanded");
 assert.equal(surfaceMode("expanded","toggle-expand",{collapseTo:"docked"}),"docked");
 assert.equal(surfaceMode("expanded","dock"),"docked");assert.throws(()=>surfaceMode("working","submit"));
});
test("logical anchors honor padding borders, RTL, invalid and out-of-host geometry",()=>{
 const host={left:100,top:50},slot={left:121,top:81,width:80,height:100},options={borderLeft:1,borderTop:1,width:200,height:300};
 assert.deepEqual(logicalAnchor(host,slot,options),{top:30,start:20,end:100,bottom:170});
 assert.deepEqual(logicalAnchor(host,slot,{...options,rtl:true}),{top:30,start:100,end:20,bottom:170});
 assert.equal(logicalAnchor(host,{...slot,width:500},options),null);
 assert.equal(logicalAnchor(host,{...slot,width:0},options),null);
});
test("controller state changes, suspend and teardown without DOM",()=>{
 const seen=[],c=createSurfaceController({onChange:v=>seen.push(v),collapseTo:()=>"docked"});
 c.dispatch("toggle-expand");c.dispatch("toggle-expand");assert.deepEqual(seen,["expanded","docked"]);
 c.setMode("working",{notify:false});c.setFamily("finance");assert.equal(c.profile.adapter,"context");
 c.suspend();c.dispatch("dock");assert.equal(c.mode,"working");c.resume();c.dispatch("dock");
 c.destroy();c.dispatch("open");assert.equal(c.mode,"docked");assert.deepEqual(seen,["expanded","docked","docked"]);
});

test("existing navigation/calendar/attention use shared profile and bounded timing",()=>{
 const values=new Map(),node={dataset:{},style:{setProperty:(k,v)=>values.set(k,v)}};
 for(const family of ["navigation","calendar","attention"]){const p=applyBehaviorProfile(node,family);assert.equal(node.dataset.surfaceFamily,family);assert.equal(node.dataset.motionLevel,p.level);assert.equal(values.get("--palma-surface-duration"),"var("+p.token+")");assert.equal(p.gesture,false);}
 assert.equal(parseSurfaceDuration("0ms"),0);assert.equal(parseSurfaceDuration(".2s",180),180);assert.equal(parseSurfaceDuration("0.24s"),240);assert.equal(parseSurfaceDuration("500ms"),360);assert.equal(parseSurfaceDuration("bad",140),140);
});
