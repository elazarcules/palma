import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const css=readFileSync(new URL("./tokens.css",import.meta.url),"utf8");
const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};
const l=h=>{const c=h.slice(1).match(/../g).map(x=>lin(parseInt(x,16)));return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const contrast=(a,b)=>{const v=[l(a),l(b)].sort((x,y)=>y-x);return(v[0]+.05)/(v[1]+.05)};
test("semantic foreground pairs exceed 5.5:1 on approved opaque surfaces in light and dark",()=>{for(const k of ["inflow","outflow","success","warning","danger","info","review","neutral"]){const colors=[...css.matchAll(new RegExp("--palma-role-"+k+":(#[A-Fa-f0-9]{6});","g"))].map(x=>x[1]);assert.equal(colors.length,3,k);for(const bg of ["#FFFFFF","#F5F6F3"])assert.ok(contrast(colors[0],bg)>=5.5,k+" light");for(const bg of ["#151515","#000000"])assert.ok(contrast(colors[1],bg)>=5.5,k+" dark");assert.equal(colors[1],colors[2],k);}});
test("geometry spacing values are modular and target remains 48px",()=>{for(const n of [1,2,3,4,6,8])assert.ok(css.includes("--palma-space-"+n+":"+(4*n)+"px;"));assert.match(css,/--palma-target:48px;/);});
