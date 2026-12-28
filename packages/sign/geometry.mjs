// Pure reference arithmetic. No PDF parser, attestation, signing or authorization.
import {createHash} from "node:crypto";
const N=1000000n;
const sha=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
const id=v=>typeof v==="string"&&/^[A-Za-z0-9_:.@-]{1,128}$/.test(v);
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const exact=(o,k)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const hash=v=>createHash("sha256").update(JSON.stringify(v),"utf8").digest("hex");
const fail=()=>{throw new RangeError("Unsupported exact PDF geometry");};
// Exact signed fixed-point PDF user-space units, six decimal places max.
// Reject rather than round unsupported precision; no exponent or noncanonical aliases.
function decimal(s){
 if(typeof s!=="string"||! /^-?(?:0|[1-9][0-9]{0,6})(?:\.[0-9]{1,6})?$/.test(s))fail();
 const negative=s[0]==="-",parts=(negative?s.slice(1):s).split(".");
 const n=BigInt(parts[0])*N+BigInt((parts[1]??"").padEnd(6,"0"));
 if(negative&&n===0n)fail();
 return negative?-n:n;
}
function box(a){
 if(!Array.isArray(a)||a.length!==4)fail();
 const [x0,y0,x1,y1]=a.map(decimal);
 if(x1-x0<N||y1-y0<N||x1-x0>14400n*N||y1-y0>14400n*N)fail();
 return [x0,y0,x1,y1];
}
const frozen=o=>{if(o&&typeof o==="object"){for(const v of Object.values(o))frozen(v);Object.freeze(o)}return o};
// "Exact" describes supplied decimal arithmetic, not proven source/parser accuracy.
// A trusted parser must resolve effective inherited boxes, rotation and UserUnit.
// Only UserUnit=1 and contained CropBox are supported by this first contract.
export function geometryManifest(input){
 if(!exact(input,["versionId","documentSha256","pages"])||!id(input.versionId)||!sha(input.documentSha256)||!Array.isArray(input.pages)||!int(input.pages.length,1,10000))fail();
 const pages=input.pages.map((p,i)=>{
  if(!exact(p,["page","mediaBox","cropBox","rotation","userUnit"])||p.page!==i+1||![0,90,180,270].includes(p.rotation)||p.userUnit!=="1")fail();
  const m=box(p.mediaBox),c=box(p.cropBox);
  if(c[0]<m[0]||c[1]<m[1]||c[2]>m[2]||c[3]>m[3])fail();
  return {page:i+1,mediaBoxMicro:m.map(String),cropBoxMicro:c.map(String),rotation:p.rotation,userUnit:"1"};
 });
 const snapshot={schema:"palma.pdf.geometry.reference.v1",versionId:input.versionId,documentSha256:input.documentSha256,pages};
 return frozen({snapshot,geometrySha256:hash(snapshot),signable:false});
}
// Map top-left display-normalized corners to PDF bottom-left user space.
// Output numerators / 10^12 are exact rational PDF units, not rounded floats.
export function mapField(manifest,field){
 const s=manifest?.snapshot;
 if(!s||s.schema!=="palma.pdf.geometry.reference.v1"||manifest.signable!==false||!sha(manifest.geometrySha256)||hash(s)!==manifest.geometrySha256)fail();
 if(!field||!int(field.page,1,s.pages.length)||!int(field.x,0,999999)||!int(field.y,0,999999)||!int(field.width,1,1000000)||!int(field.height,1,1000000)||field.x+field.width>1000000||field.y+field.height>1000000)fail();
 const p=s.pages[field.page-1],[l,b,r,t]=p.cropBoxMicro.map(BigInt),w=r-l,h=t-b;
 const xy=(u,v)=>{
  const x=BigInt(u),y=BigInt(v);
  if(p.rotation===0)return [l*N+w*x,t*N-h*y];
  if(p.rotation===90)return [l*N+w*y,b*N+h*x];
  if(p.rotation===180)return [r*N-w*x,b*N+h*y];
  if(p.rotation===270)return [r*N-w*y,t*N-h*x];
  return fail();
 };
 const corners=[xy(field.x,field.y),xy(field.x+field.width,field.y),xy(field.x,field.y+field.height),xy(field.x+field.width,field.y+field.height)];
 const xs=corners.map(a=>a[0]),ys=corners.map(a=>a[1]),min=a=>a.reduce((x,y)=>x<y?x:y),max=a=>a.reduce((x,y)=>x>y?x:y);
 return frozen({page:field.page,geometrySha256:manifest.geometrySha256,denominator:"1000000000000",rect:[min(xs),min(ys),max(xs),max(ys)].map(String),signable:false});
}
