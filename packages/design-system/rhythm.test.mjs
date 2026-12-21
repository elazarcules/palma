import test from "node:test";
import assert from "node:assert/strict";
import {rhythm,lunarPhase,moonPaths,moonNames,sunrise,sun,moonCraters,moonDots,illuminatedAt,drawCelestial} from "./rhythm.mjs";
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

test("fixed craters only on illuminated region, responsive detail and no new-moon craters",()=>{
 for(let p=0;p<8;p++){
  assert.equal(moonCraters(p,16).length,0);
  assert.ok(moonCraters(p,20,"nav").length<=1);
  assert.ok(moonCraters(p,32,"display").length<=2);
  assert.ok(moonCraters(p,48,"display").length<=3);
  if(p===0)assert.equal(moonCraters(p,48,"display").length,0);
  else assert.equal(moonCraters(p,20).length,1);
  for(const c of moonCraters(p,48,"display"))for(let n=0;n<72;n++){
   const a=n*Math.PI/36,clearance=c.r+1.15;
   assert.ok(illuminatedAt(p,c.cx+clearance*Math.cos(a),c.cy+clearance*Math.sin(a)),"crater outside phase "+p);
  }
 }
 assert.deepEqual(moonCraters(4,48,"display"),moonCraters(4,48,"display"));
 assert.equal(moonCraters(4,48,"display").length,3);
});

test("new optical lunar detail stays inside lit surface and out of compact navigation",()=>{
 for(let phase=0;phase<8;phase++){
  assert.deepEqual(moonDots(phase,20,"nav"),[]);
  assert.deepEqual(moonDots(phase,23,"display"),[]);
  assert.deepEqual(moonDots(phase,48,"nav"),[]);
  for(const size of [24,32,48]){
   const dots=moonDots(phase,size,"display"),rings=moonCraters(phase,size,"display");
   assert.ok(dots.length<=(size>=48?3:2));
   if(phase===0)assert.equal(dots.length,0);
   else assert.ok(dots.length>0,"missing detail for phase "+phase);
   for(const dot of dots){
    for(let n=0;n<72;n++){
     const a=n*Math.PI/36,c=dot.r+.9;
     assert.ok(illuminatedAt(phase,dot.cx+c*Math.cos(a),dot.cy+c*Math.sin(a)));
    }
    for(const ring of rings)assert.ok(Math.hypot(dot.cx-ring.cx,dot.cy-ring.cy)>=dot.r+ring.r+1.25);
   }
  }
 }
 assert.equal(moonPaths[0],moonPaths[4]);
 assert.ok(moonPaths[2].includes("L12 2.5"));
 assert.ok(moonPaths[6].includes("L12 2.5"));
});
test("shared renderer switches lunar details, new moon and daylight without leftovers",()=>{
 const make=tag=>({tag,attrs:{},setAttribute(k,v){this.attrs[k]=v;}});
 const svg={...make("svg"),ownerDocument:{createElementNS(ns,tag){return make(tag);}},children:[],replaceChildren(...nodes){this.children=nodes;},append(node){this.children.push(node);}};
 const state=phase=>({period:"night",phase,path:moonPaths[phase],dashed:phase===0});
 drawCelestial(svg,state(4),{size:32,variant:"display"});
 assert.equal(svg.attrs.viewBox,"0 0 24 24");assert.equal(svg.attrs["aria-hidden"],"true");
 assert.ok(svg.children.some(n=>"data-lunar-dot" in n.attrs));
 drawCelestial(svg,state(4),{size:20,variant:"nav"});assert.equal(svg.children.length,2);
 drawCelestial(svg,state(0));assert.equal(svg.children.length,1);assert.equal(svg.children[0].attrs["stroke-dasharray"],"2 3");
 drawCelestial(svg,{period:"day",path:sun});assert.equal(svg.children.length,1);assert.equal(svg.children[0].attrs.d,sun);assert.equal(svg.children[0].attrs["stroke-dasharray"],undefined);
});
