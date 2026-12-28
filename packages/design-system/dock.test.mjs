import test from "node:test";
import assert from "node:assert/strict";
import {dockDrag,dockDetent,dockViewport,createDockGeometry,bindDockGrip,dockPreviewHeight} from "./dock.mjs";
test("vertical intent, horizontal rejection and touch slop",()=>{
 assert.equal(dockDrag(2,5),"pending");assert.equal(dockDrag(20,-3),"cancel");assert.equal(dockDrag(2,-20),"vertical");
});
test("two detents require displacement and cancellation preserves state",()=>{
 for(const open of [false,true])for(const dy of [-200,0,200])assert.equal(dockDetent(open,dy,true),open);
 assert.equal(dockDetent(false,-47),false);assert.equal(dockDetent(false,-48),true);
 assert.equal(dockDetent(true,47),true);assert.equal(dockDetent(true,48),false);
});
test("stable reserve is independent of visual viewport movement; pinch zoom is native",()=>{
 assert.deepEqual(dockViewport({layoutHeight:900,visualHeight:600,offsetTop:30,baseHeight:116,keyboardActive:true}),{height:600,bottom:270,reserve:128});
 assert.equal(dockViewport({layoutHeight:900,visualHeight:400,scale:2,baseHeight:116}).bottom,0);
 assert.equal(dockViewport({layoutHeight:900,visualHeight:700.4,baseHeight:116}).reserve,128);
});
test("viewport bursts coalesce; unchanged measurements do not rewrite styles",()=>{
 let cb,writes=0;const style={getPropertyValue:k=>vars[k]??"",setProperty:(k,v)=>{vars[k]=v;writes++;}},vars={};
 const win={innerHeight:900,visualViewport:{height:600},requestAnimationFrame:f=>(cb=f,1),cancelAnimationFrame:()=>{}};
 const root={style,ownerDocument:{documentElement:{style}}},base={isConnected:true,getBoundingClientRect:()=>({height:116})};
 const g=createDockGeometry({win,root,base,active:()=>true});g.schedule();const first=cb;g.schedule();assert.equal(cb,first);cb();assert.equal(writes,4);g.schedule();cb();assert.equal(writes,4);
});
function gripHarness(open=false){
 const handlers=new Map(),settled=[],previews=[];let captured=null,allowed=true,toggles=0;
 const button={addEventListener:(name,fn)=>handlers.set(name,fn),setPointerCapture:id=>{captured=id;},hasPointerCapture:id=>captured===id,releasePointerCapture:()=>{captured=null;}};
 const cancel=bindDockGrip(button,{isOpen:()=>open,canStart:()=>allowed,preview:p=>previews.push(p),settle:(next,opts)=>{settled.push([next,opts]);open=next;},toggle:()=>{toggles++;open=!open;}});
 const event=(name,x=0,y=0,extra={})=>handlers.get(name)({pointerId:1,isPrimary:true,button:0,clientX:x,clientY:y,detail:1,...extra});
 return {event,cancel,settled,previews,disallow:()=>{allowed=false;},get captured(){return captured;},get toggles(){return toggles;}};
}
test("dock release samples actual coordinates even without a final pointermove",()=>{
 const g=gripHarness();g.event("pointerdown",0,100);g.event("pointermove",0,80);g.event("pointerup",0,30);g.event("click");
 assert.deepEqual(g.settled,[[true,{fromDrag:true}]]);assert.equal(g.toggles,0);assert.equal(g.captured,null);
 const h=gripHarness(true);h.event("pointerdown",0,30);h.event("pointerup",0,100);h.event("click");
 assert.deepEqual(h.settled,[[false,{fromDrag:true}]]);assert.equal(h.toggles,0);
});
test("dock reversal uses release position and horizontal gestures remain rejected",()=>{
 const g=gripHarness();g.event("pointerdown",0,100);g.event("pointermove",0,20);g.event("pointerup",0,95);g.event("click");
 assert.deepEqual(g.settled,[[false,{fromDrag:true}]]);assert.equal(g.toggles,0);
 const h=gripHarness();h.event("pointerdown",0,100);h.event("pointermove",20,99);h.event("pointerup",20,10);h.event("click");
 assert.deepEqual(h.settled,[]);assert.equal(h.toggles,0);
});
test("permission loss and cancellation release capture without toggling",()=>{
 const g=gripHarness();g.event("pointerdown",0,100);g.event("pointermove",0,80);g.disallow();g.event("pointermove",0,30);g.event("pointerup",0,30);
 assert.deepEqual(g.settled,[]);assert.equal(g.previews.at(-1),null);assert.equal(g.captured,null);
 const h=gripHarness();h.event("pointerdown",0,100);h.event("pointermove",0,20);h.event("pointercancel");h.event("click");
 assert.deepEqual(h.settled,[]);assert.equal(h.toggles,0);assert.equal(h.captured,null);
});
test("tap and keyboard remain available; cancelled pointer does not swallow keyboard activation",()=>{
 const g=gripHarness();g.event("pointerdown");g.event("pointerup");g.event("click");assert.equal(g.toggles,1);
 g.event("pointerdown");g.cancel();g.event("click",0,0,{detail:0});assert.equal(g.toggles,2);
});
test("preview height is proportional to capped available overlay and clamps invalid input",()=>{
 assert.equal(dockPreviewHeight(.5,300),"calc(min(300px, var(--dock-overlay-limit, 100dvh)) * 0.5)");
 assert.equal(dockPreviewHeight(2,300),"calc(min(300px, var(--dock-overlay-limit, 100dvh)) * 1)");
 assert.equal(dockPreviewHeight(NaN,-1),"calc(min(0px, var(--dock-overlay-limit, 100dvh)) * 0)");
});

test("pinch and pan leave dock geometry stable until normal scale returns",()=>{
 let cb,writes=0;const vars={},style={getPropertyValue:k=>vars[k]??"",setProperty:(k,v)=>{vars[k]=v;writes++;}};
 const win={innerHeight:900,visualViewport:{height:600,offsetTop:0,scale:1},requestAnimationFrame:f=>(cb=f,1),cancelAnimationFrame:()=>{}};
 const root={style,ownerDocument:{documentElement:{style},activeElement:{matches:()=>true}}},base={isConnected:true,getBoundingClientRect:()=>({height:116})};
 const g=createDockGeometry({win,root,base,active:()=>true});g.schedule();cb();assert.equal(vars["--dock-keyboard"],"300px");const prior=writes;
 win.visualViewport={height:250,offsetTop:80,scale:2};g.schedule();cb();assert.equal(writes,prior);assert.equal(vars["--dock-keyboard"],"300px");
 win.visualViewport={height:900,offsetTop:0,scale:1};g.schedule();cb();assert.equal(vars["--dock-keyboard"],"0px");assert.equal(vars["--dock-reserve"],"128px");
});

test("browser chrome cannot displace dock; keyboard compensation is explicit and bounded",()=>{
 for(const visualHeight of [899,870,820,600])assert.equal(dockViewport({layoutHeight:900,visualHeight,baseHeight:124}).bottom,0);
 assert.equal(dockViewport({layoutHeight:900,visualHeight:830,baseHeight:124,keyboardActive:true}).bottom,0);
 assert.equal(dockViewport({layoutHeight:900,visualHeight:600,baseHeight:124,keyboardActive:true}).bottom,300);
 assert.equal(dockViewport({layoutHeight:900,visualHeight:600,baseHeight:124,keyboardActive:true,offsetTop:30}).reserve,136);
});
