import test from "node:test";
import assert from "node:assert/strict";
import {createField,moveField,issues,FIXTURE} from "./sign-layout.mjs";
const a=createField({id:"a",recipientId:FIXTURE[0].id,page:1,type:"signature"});
const b=createField({id:"b",recipientId:FIXTURE[1].id,page:2,type:"signature"});
test("physical coordinates clamp, without mutating the original",()=>{
 assert.deepEqual(moveField(a,-50,2000000),{...a,x:0,y:1000000-a.height});assert.equal(a.x,100000);
 assert.throws(()=>moveField(a,NaN,0));assert.throws(()=>createField({id:"c",recipientId:"unknown",page:1,type:"signature"}));
});
test("review flags missing signatures, same-page overlap and gaps",()=>{
 assert.deepEqual(issues({recipients:FIXTURE,fields:[a,b]}),[]);
 assert.deepEqual(issues({recipients:FIXTURE,fields:[a]}),["missing"]);
 assert.deepEqual(issues({recipients:FIXTURE,fields:[a,{...b,page:1}]}),["overlap"]);
 assert.deepEqual(issues({recipients:[{...FIXTURE[0],stage:2},FIXTURE[1]],fields:[a,b]}),["order"]);
});
