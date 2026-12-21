import test from "node:test";
import assert from "node:assert/strict";
import {appearancePreferences,createBrandReveal} from "./appearance.mjs";
test("enhanced appearance defaults and explicit local opt outs",()=>{
 assert.deepEqual(appearancePreferences(),{material:true,dynamicLogo:true,motion:true});
 assert.deepEqual(appearancePreferences({material:false,dynamicLogo:false,motion:false}),{material:false,dynamicLogo:false,motion:false});
 assert.equal(appearancePreferences({material:"false"}).material,true);
});
test("bounded brand reveal, replay, RTL/LTR and reduced motion",()=>{
 for(const rtl of [true,false]){
  let callbacks=new Map(),seq=0,frames=[],cancelled=0,reduce=false;
  const name={hidden:true,getAnimations:()=>[{cancel:()=>cancelled++}],animate:(f,o)=>frames.push([f,o])};
  const r=createBrandReveal(name,{rtl:()=>rtl,reduced:()=>reduce,schedule:(f,ms)=>{callbacks.set(++seq,[f,ms]);return seq},unschedule:i=>callbacks.delete(i)});
  r.show();assert.equal(name.hidden,false);assert.equal(frames[0][1].duration,1350);
  assert.equal(frames[0][0][0].clipPath,rtl?"inset(0 0 0 100%)":"inset(0 100% 0 0)");
  r.show();assert.equal(callbacks.size,1);
  [...callbacks.values()][0][0]();assert.equal(name.hidden,true);
  reduce=true;r.show();assert.equal(frames.length,2);assert.equal([...callbacks.values()][0][1],1000);r.hide();assert.equal(callbacks.size,0);assert.ok(cancelled>0);
 }
});

test("coupled geometry collapses during the wordmark exit and cancels both timers on replay",()=>{
 let jobs=new Map(),seq=0,reduce=false;
 const name={hidden:true,dataset:{},getAnimations:()=>[],animate:()=>{}};
 const r=createBrandReveal(name,{coupled:true,rtl:()=>true,reduced:()=>reduce,schedule:(f,ms)=>{jobs.set(++seq,{f,ms});return seq;},unschedule:id=>jobs.delete(id)});
 r.show();assert.equal(name.dataset.geometry,"open");assert.deepEqual([...jobs.values()].map(x=>x.ms),[999,1350]);
 const [k,v]=[...jobs][0];jobs.delete(k);v.f();assert.equal(name.hidden,false);assert.equal(name.dataset.geometry,"closed");
 r.show();assert.equal(name.dataset.geometry,"open");assert.equal(jobs.size,2);
 r.hide();assert.equal(jobs.size,0);assert.equal(name.dataset.geometryMotion,"off");assert.equal(name.hidden,true);
 reduce=true;r.show();assert.equal(name.dataset.geometryMotion,"off");assert.equal(jobs.size,1);
});