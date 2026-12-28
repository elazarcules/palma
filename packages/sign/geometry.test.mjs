import test from "node:test";
import assert from "node:assert/strict";
import {geometryManifest,mapField} from "./geometry.mjs";
const source={versionId:"v1",documentSha256:"a".repeat(64)};
const pg=rotation=>({page:1,mediaBox:["-20","-30","500","700"],cropBox:["10","20","210","420"],rotation,userUnit:"1"});
const field={page:1,x:100000,y:200000,width:300000,height:400000};
const expected={0:[30,180,90,340],90:[50,60,130,180],180:[130,100,190,260],270:[90,260,170,380]};
test("all four rotations and nonzero crop origin map exactly",()=>{
 for(const angle of [0,90,180,270]){
  const g=geometryManifest({...source,pages:[pg(angle)]});
  const r=mapField(g,field);
  assert.deepEqual(r.rect,expected[angle].map(n=>String(BigInt(n)*1000000000000n)));
  assert.equal(r.signable,false);assert.equal(r.geometrySha256,g.geometrySha256);
 }
});
test("full display maps to exact negative-origin fractional crop at every rotation",()=>{
 for(const rotation of [0,90,180,270]){
  const p={...pg(rotation),cropBox:["-10.123456","-20.000001","210.123456","420.000001"]};
  const g=geometryManifest({...source,pages:[p]});
  assert.deepEqual(mapField(g,{page:1,x:0,y:0,width:1000000,height:1000000}).rect,
   ["-10123456000000","-20000001000000","210123456000000","420000001000000"]);
 }
});
test("sub-micro result is preserved as rational, never rounded",()=>{
 const p={...pg(0),cropBox:["0","0","1.000001","1.000001"]};
 assert.equal(mapField(geometryManifest({...source,pages:[p]}),{page:1,x:1,y:1,width:1,height:1}).rect[0],"1000001");
});
test("unsupported precision, user unit, scope and malformed boxes rejected",()=>{
 for(const patch of [{userUnit:"2"},{rotation:45},{page:2},{cropBox:["0","0","1.0000001","3"]},{cropBox:["0","0","501","700"]},{cropBox:["0","0","0","3"]},{cropBox:["-0","0","3","3"]},{cropBox:[0,"0","3","3"]},{cropBox:["0","0","1e2","3"]}])assert.throws(()=>geometryManifest({...source,pages:[{...pg(0),...patch}]}));
 const g=geometryManifest({...source,pages:[pg(0)]});
 for(const patch of [{page:2},{width:0},{x:999999},{y:-1},{x:0.5}])assert.throws(()=>mapField(g,{...field,...patch}));
 assert.throws(()=>mapField({...g,snapshot:{...g.snapshot,versionId:"v2"}},field));
 assert.notEqual(g.geometrySha256,geometryManifest({...source,versionId:"v2",pages:[pg(0)]}).geometrySha256);
 assert.notEqual(g.geometrySha256,geometryManifest({...source,pages:[pg(90)]}).geometrySha256);
 assert.ok(Object.isFrozen(g.snapshot.pages[0]));
});
