import test from "node:test";
import assert from "node:assert/strict";
import {BEHAVIOR_PROFILES,behaviorProfile,ATTENTION_PROFILES,FOCUS_GEOMETRY,attentionProfile,attentionPresentation,applyAttentionProfile,applyBehaviorProfile,parseSurfaceDuration,anchoredEntryOffset,surfaceOutlinePlan,surfaceMode,logicalAnchor} from "./surface-behavior.mjs";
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

test("measured entry is directional, bounded, independent of text and rejects invalid geometry",()=>{
 const from={left:100,top:100,width:48,height:48},to={left:300,top:400,width:480,height:300},vp={width:900,height:900};
 const a=anchoredEntryOffset(from,to,vp);assert.ok(a.x<0&&a.y<0&&Math.hypot(a.x,a.y)<=18.00001);
 const b=anchoredEntryOffset({...from,left:800},to,vp);assert.ok(b.x>0&&b.y<0);
 assert.equal(anchoredEntryOffset({...from,top:-100},to,vp),null);
 assert.equal(anchoredEntryOffset(null,to,vp),null);assert.equal(anchoredEntryOffset(from,{...to,width:0},vp),null);
 assert.ok(Math.hypot(...Object.values(anchoredEntryOffset(from,to,vp,100)))<=24.00001);
});

test("outline geometry is source-to-target, clipped, immutable and never fabricated",()=>{
 const vp={width:390,height:844},source={left:15,top:410,width:80,height:48},target={left:0,top:422,width:390,height:422};
 const p=surfaceOutlinePlan(source,target,vp);assert.deepEqual(p,{from:source,to:target});assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.from)&&Object.isFrozen(p.to));
 assert.deepEqual(surfaceOutlinePlan({...source,left:-10},target,vp).from,{left:0,top:410,width:70,height:48});
 assert.equal(surfaceOutlinePlan({...source,left:391},target,vp),null);
 assert.equal(surfaceOutlinePlan({...source,left:389},target,vp),null);
 assert.equal(surfaceOutlinePlan(source,{...target,top:900},vp),null);
});

test("attention intent is independent from motion and visual detent",()=>{
 assert.ok(Object.isFrozen(ATTENTION_PROFILES)&&Object.values(ATTENTION_PROFILES).every(Object.isFrozen));
 assert.equal(attentionProfile("browse").modal,false);assert.equal(attentionProfile("inspect").modal,false);
 assert.deepEqual(attentionProfile("execute"),{modal:true,desktopHeight:"viewport",scrim:.48});
 const vars=new Map(),node={dataset:{},style:{setProperty:(k,v)=>vars.set(k,v)}};
 applyAttentionProfile(node,"execute");assert.equal(node.dataset.attentionMode,"execute");assert.equal(vars.get("--palma-focus-scrim"),"0.48");
 assert.throws(()=>attentionProfile("toString"));
});

test("shared attention presentation preserves modality and publishes geometry centrally",()=>{
 assert.ok(Object.isFrozen(FOCUS_GEOMETRY));assert.ok(FOCUS_GEOMETRY.mobileExpanded>FOCUS_GEOMETRY.mobileWorking);
 assert.equal(attentionPresentation("inspect").modal,false);assert.deepEqual(attentionPresentation("inspect",{modal:true}),{mode:"inspect",modal:true,scrim:attentionProfile("execute").scrim});
 assert.throws(()=>attentionPresentation("browse",{modal:true}));assert.throws(()=>attentionPresentation("execute",{modal:false}));
 const values=new Map(),node={dataset:{},style:{setProperty:(k,v)=>values.set(k,v)}};
 applyAttentionProfile(node,"execute");assert.equal(node.dataset.attentionPresentation,"modal");assert.equal(values.get("--palma-focus-working-width"),FOCUS_GEOMETRY.workingWidth+"px");assert.equal(values.get("--palma-focus-mobile-expanded"),String(FOCUS_GEOMETRY.mobileExpanded));
 applyAttentionProfile(node,"inspect");assert.equal(node.dataset.attentionPresentation,"inline");assert.equal(values.get("--palma-focus-scrim"),"0");
});
