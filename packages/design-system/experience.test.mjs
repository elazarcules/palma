import test from "node:test";
import assert from "node:assert/strict";
import {createSense,patterns,experiencePreferences,createWebTone} from "./sense.mjs";
import {createRewind,createGrace,ACTIONS} from "./rewind.mjs";
test("all haptic patterns bounded and immutable",()=>{for(const p of Object.values(patterns)){assert.ok(Object.isFrozen(p));assert.ok(p.every(n=>Number.isInteger(n)&&n>=0));assert.ok(p.reduce((a,b)=>a+b,0)<=200);}});
test("simple experience defaults and legacy migration preserve opt-outs",()=>{
 assert.deepEqual(experiencePreferences(),{haptics:true,sound:false,respectSilent:true,grace:false,seconds:5,manual:false});
 assert.equal(experiencePreferences({profile:"off"}).haptics,false);
 assert.equal(experiencePreferences({profile:"tactile",court:true}).haptics,false);
 assert.equal(experiencePreferences({haptics:true,court:true}).haptics,true);
 assert.equal(experiencePreferences({grace:true,seconds:20}).seconds,20);
});
test("sense independent channels, full gesture library, system overrides, verification and rate limits",()=>{
 let calls=[],tones=[],time=0,visible=true,state={},stops=0;
 const s=createSense({vibrate:p=>{calls.push(p);return true},play:e=>{tones.push(e);return true},stopSound:()=>stops++,system:()=>state,now:()=>time,visible:()=>visible});
 assert.equal(s.emit("selection",{userInitiated:true}),false);
 s.configure({haptics:true,sound:false});
 assert.equal(s.emit("selection"),false);assert.equal(s.emit("success",{userInitiated:true}),false);
 assert.equal(s.emit("snap",{userInitiated:true}),true);
 assert.equal(s.emit("selection",{userInitiated:true}),false);
 time=120;assert.equal(s.emit("selection",{userInitiated:true}),true);
 assert.equal(s.emit("success",{userInitiated:true,confirmed:true}),true);assert.equal(tones.length,0);
 s.configure({haptics:false,sound:true});time=300;
 assert.equal(s.emit("success",{userInitiated:true,confirmed:true}),true);assert.deepEqual(tones,["success"]);assert.equal(calls.at(-1),0);
 state={silent:true};time=600;assert.equal(s.emit("error",{userInitiated:true}),false);
 s.configure({haptics:true,sound:true,respectSilent:false});state={silent:true,haptics:false,sound:false};
 assert.equal(s.emit("error",{userInitiated:true}),false);
 state={silent:true};assert.equal(s.emit("error",{userInitiated:true}),true);
 visible=false;time=900;assert.equal(s.emit("success",{userInitiated:true,confirmed:true}),false);
 assert.ok(stops>0);
 const unsupported=createSense({vibrate:()=>false,visible:()=>true});unsupported.configure({haptics:true});assert.equal(unsupported.emit("selection",{userInitiated:true}),false);
 assert.equal(createWebTone().play("success"),false);
});
test("scope-isolated undo/redo, failed inverse retained, new action clears redo",()=>{let data={a:{x:true,y:true},b:{x:true}};const h=createRewind({apply:(s,id,v)=>{if(data[s][id]===v)return false;data[s][id]=v;return true}});h.record("a","x");assert.equal(h.change("b","undo"),false);assert.equal(h.change("a","undo"),true);assert.equal(data.b.x,true);assert.equal(h.change("a","redo"),true);data.a.x=false;assert.equal(h.change("a","undo"),false);assert.equal(h.state("a").undo,1);data.a.x=true;assert.equal(h.change("a","undo"),true);h.record("a","y");assert.equal(h.state("a").redo,0);h.clear("a");assert.deepEqual(h.state("a"),{undo:0,redo:0});});
test("Grace is off by default and cannot be used for revocation",()=>{assert.equal(ACTIONS["task.complete"].defaultGraceMs,0);assert.equal(ACTIONS["share.revoke"].grace,false);});
test("Grace cancel, manual execution, guard, timeout and single flight",()=>{let callback=null,time=0,executed=0,valid=true;const g=createGrace({now:()=>time,schedule:(f)=>{callback=f;return 1},unschedule:()=>{callback=null}});const start=ms=>g.start({ms,guard:()=>valid,run:()=>executed++});assert.equal(start(1),false);assert.equal(start(5000),true);assert.equal(start(5000),false);time=1000;assert.equal(g.remaining(),4000);assert.equal(g.cancel(),true);assert.equal(callback,null);assert.equal(executed,0);assert.equal(start(null),true);assert.equal(g.remaining(),null);assert.equal(g.execute(),true);assert.equal(g.execute(),false);assert.equal(executed,1);assert.equal(start(3000),true);valid=false;callback();assert.equal(executed,1);valid=true;assert.equal(start(3000),true);callback();assert.equal(executed,2);});

test("P1 local entrance recipes remain bounded and immutable",async()=>{
 const {FLOW_RECIPES,motionEnter,cancelEnter}=await import("./flow.mjs");
 assert.ok(Object.isFrozen(FLOW_RECIPES));
 for(const recipe of Object.values(FLOW_RECIPES)){assert.ok(Object.isFrozen(recipe));assert.ok(recipe.ms<=360&&recipe.offset<=6);}
 const animations=[];
 const doc={hidden:false,documentElement:{dataset:{}},defaultView:{matchMedia:()=>({matches:false}),getComputedStyle:()=>({getPropertyValue:()=>""})}};
 const node={ownerDocument:doc,isConnected:true,closest:()=>null,getClientRects:()=>[{}],animate:(frames,timing)=>{const a={frames,timing,cancelled:false,addEventListener(){},cancel(){this.cancelled=true;}};animations.push(a);return a;}};
 const a=motionEnter(node,"surface");assert.equal(a.timing.duration,280);
 const b=motionEnter(node,"menu");assert.equal(a.cancelled,true);assert.equal(b.timing.duration,180);cancelEnter(node);assert.equal(b.cancelled,true);
 doc.documentElement.dataset.motion="reduce";assert.equal(motionEnter(node,"context"),null);
 doc.documentElement.dataset.motion="full";doc.hidden=true;assert.equal(motionEnter(node,"context"),null);
 assert.equal(animations.length,2);
});
