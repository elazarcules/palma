import test from "node:test";import assert from "node:assert/strict";import {splitAnchor} from "./evidence-reader.mjs";
test("unicode offsets and exact quote",()=>assert.deepEqual(splitAnchor("א😀בג",1,{start_char:3,length:2,quote:"בג"}),{before:"א😀",quote:"בג",after:""}));
test("nonzero absolute offset",()=>assert.deepEqual(splitAnchor("מקור תקין",101,{start_char:106,length:4,quote:"תקין"}),{before:"מקור ",quote:"תקין",after:""}));
test("wrong or out of range anchor fails closed",()=>{assert.equal(splitAnchor("abc",1,{start_char:2,length:2,quote:"xx"}),null);assert.equal(splitAnchor("abc",1,{start_char:3,length:2,quote:"cd"}),null);});
