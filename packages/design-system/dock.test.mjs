import test from "node:test";
import assert from "node:assert/strict";
import {dockDrag,dockDetent} from "./dock.mjs";
test("vertical intent, horizontal rejection and touch slop",()=>{
 assert.equal(dockDrag(2,5),"pending");assert.equal(dockDrag(20,-3),"cancel");assert.equal(dockDrag(2,-20),"vertical");
});
test("two detents require displacement and cancellation preserves state",()=>{
 for(const open of [false,true])for(const dy of [-200,0,200])assert.equal(dockDetent(open,dy,true),open);
 assert.equal(dockDetent(false,-47),false);assert.equal(dockDetent(false,-48),true);
 assert.equal(dockDetent(true,47),true);assert.equal(dockDetent(true,48),false);
});