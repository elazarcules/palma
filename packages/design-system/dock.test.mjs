import test from "node:test";
import assert from "node:assert/strict";
import {dockDrag,dockDetent,dockViewport,createDockGeometry} from "./dock.mjs";
test("vertical intent, horizontal rejection and touch slop",()=>{
 assert.equal(dockDrag(2,5),"pending");assert.equal(dockDrag(20,-3),"cancel");assert.equal(dockDrag(2,-20),"vertical");
});
test("two detents require displacement and cancellation preserves state",()=>{
 for(const open of [false,true])for(const dy of [-200,0,200])assert.equal(dockDetent(open,dy,true),open);
 assert.equal(dockDetent(false,-47),false);assert.equal(dockDetent(false,-48),true);
 assert.equal(dockDetent(true,47),true);assert.equal(dockDetent(true,48),false);
});
test("stable reserve is independent of visual viewport movement; pinch zoom is native",()=>{
 assert.deepEqual(dockViewport({layoutHeight:900,visualHeight:600,offsetTop:30,baseHeight:116}),{height:600,bottom:270,reserve:128});
 assert.equal(dockViewport({layoutHeight:900,visualHeight:400,scale:2,baseHeight:116}).bottom,0);
 assert.equal(dockViewport({layoutHeight:900,visualHeight:700.4,baseHeight:116}).reserve,128);
});
test("viewport bursts coalesce; unchanged measurements do not rewrite styles",()=>{
 let cb,writes=0;const style={getPropertyValue:k=>vars[k]??"",setProperty:(k,v)=>{vars[k]=v;writes++;}},vars={};
 const win={innerHeight:900,visualViewport:{height:600},requestAnimationFrame:f=>(cb=f,1),cancelAnimationFrame:()=>{}};
 const root={style,ownerDocument:{documentElement:{style}}},base={isConnected:true,getBoundingClientRect:()=>({height:116})};
 const g=createDockGeometry({win,root,base,active:()=>true});g.schedule();const first=cb;g.schedule();assert.equal(cb,first);cb();assert.equal(writes,4);g.schedule();cb();assert.equal(writes,4);
});
