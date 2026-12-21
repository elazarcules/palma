import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {rhythm,lunarPhase,moonPaths,moonNames,sunrise,sun,moonArtwork,drawCelestial} from "./rhythm.mjs";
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

// SHA-256 of each canonical tuple array, independently extracted from the uploaded SVG XML.
const sourceHashes=[
 "5d8913f908b19415245a480daa41518a8248e4bd53de6d27928f19fc80f26974",
 "1531888162130dbe3e9ca2ad40991ab431119c3ded1526293710f5e5eb54b213",
 "c69ebba50dde0306ad44087526da72693d7290031547c036016226524996970f",
 "bf7cab02e851590cbd930c85fe1b071e51b56ab9d24a3acaf2cae5f888f1f7a0",
 "effad1252748c4a4bbab3ce3d21f9f09974eff02ff16dc5f68257da7b25e4f07",
 "373cec4d8232d933f2d8b0d53cc733095a88c1386d40e0be2d2e28c22f3e948f",
 "be4478c63cb93829a19e1245f428b0d222a1561a2733b69f53f91ef178f9a0b5"
];
test("all seven source SVG geometries and stroke widths match the supplied artwork",()=>{
 assert.equal(moonArtwork.length,8);
 for(let phase=1;phase<=7;phase++)assert.equal(createHash("sha256").update(JSON.stringify(moonArtwork[phase])).digest("hex"),sourceHashes[phase-1]);
});
test("all source elements are rendered at actual home, mobile and desktop sizes",()=>{
 const make=tag=>({tag,attrs:{},setAttribute(k,v){this.attrs[k]=v;}});
 const svg={...make("svg"),ownerDocument:{createElementNS(ns,tag){return make(tag);}},children:[],replaceChildren(...nodes){this.children=nodes;}};
 for(const [size,variant] of [[20,"nav"],[21,"nav"],[32,"display"]]){
  for(let phase=0;phase<8;phase++){
   drawCelestial(svg,{period:"night",phase,path:moonPaths[phase],dashed:phase===0},{size,variant});
   assert.equal(svg.attrs.viewBox,"0 0 24 24");assert.equal(svg.attrs["aria-hidden"],"true");
   const tuples=svg.children.map(({tag,attrs:a})=>tag==="path"?["p",a.d,Number(a["stroke-width"])]:["c",Number(a.cx),Number(a.cy),Number(a.r),Number(a["stroke-width"])]);
   assert.deepEqual(tuples,moonArtwork[phase]);
   assert.equal(svg.children[0].attrs["stroke-dasharray"],phase===0?"2 3":undefined);
  }
 }
 drawCelestial(svg,{period:"day",path:sun});assert.equal(svg.children.length,1);assert.equal(svg.children[0].attrs.d,sun);assert.equal(svg.children[0].attrs["stroke-dasharray"],undefined);
});
