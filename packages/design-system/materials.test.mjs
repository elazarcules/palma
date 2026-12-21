import test from "node:test";
import assert from "node:assert/strict";
import {mosaicCells,MOSAIC_COLUMNS,MOSAIC_ROWS} from "./privacy.mjs";
import {readFileSync} from "node:fs";
const rgb=h=>h.match(/../g).map(v=>parseInt(v,16));
const lum=a=>a.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
const css=readFileSync(new URL("./materials.css",import.meta.url),"utf8");
const token=(block,name)=>{const result=block.match(new RegExp("--"+name+":#([0-9A-Fa-f]{6})"));assert.ok(result,name);return rgb(result[1]);};
test("opaque pilot gradient contrast sampled across both themes",()=>{
 const light=css.split(":root[data-theme=dark]")[0],dark=css.split(":root[data-theme=dark]")[1].split("@media")[0];
 for(const [block,fg] of [[light,"FFFFFF"],[dark,"10241D"]]){
  const a=token(block,"opt-accent-top"),b=token(block,"opt-accent-bottom");
  for(let i=0;i<=100;i++)assert.ok(contrast(rgb(fg),a.map((x,j)=>x+(b[j]-x)*i/100))>=5.5);
 }
 for(const [block,fg] of [[light,"52615D"],[dark,"ADADAD"]]){
  const a=token(block,"opt-float-top"),b=token(block,"opt-float-bottom"),border=token(block,"opt-functional-border");
  for(let i=0;i<=100;i++){const bg=a.map((x,j)=>x+(b[j]-x)*i/100);assert.ok(contrast(rgb(fg),bg)>=5.5);assert.ok(contrast(border,bg)>=3.5);}
 }
});
test("synthetic mosaic has fixed public dimensions and only opaque palette indexes",()=>{
 for(let n=0;n<10;n++){const cells=mosaicCells();assert.equal(cells.length,72);assert.equal(MOSAIC_COLUMNS,24);assert.equal(MOSAIC_ROWS,3);
 for(let i=0;i<cells.length;i++){const c=cells[i];assert.equal(c.x,i%24);assert.equal(c.y,Math.floor(i/24));assert.ok([0,1,2].includes(c.tone));assert.deepEqual(Object.keys(c),["x","y","tone"]);}}
});
