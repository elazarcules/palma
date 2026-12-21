import test from "node:test";
import assert from "node:assert/strict";
import {revealTiming,revealProgress,createElasticReveal,edgeState} from "./elastic-reveal.mjs";
test("one bounded journey, full endpoint, hold and spring recoil",()=>{
 const t=revealTiming(180);
 assert.equal(revealProgress(0,t),0);
 assert.equal(revealProgress(t.delay+t.out,t),1);
 assert.equal(revealProgress(t.delay+t.out+200,t),1);
 const start=t.delay+t.out+t.hold;
 assert.equal(revealProgress(start+t.back*.74,t),0);
 assert.ok(revealProgress(start+t.back*.87,t)>.03);
 assert.equal(revealProgress(t.total,t),0);
 assert.equal(revealProgress(t.total+100,t),0);
 for(let i=0;i<t.total;i++)assert.ok(revealProgress(i,t)>=0&&revealProgress(i,t)<=1);
 assert.ok(revealTiming(9000).total<4000);
});
test("native RTL/LTR scroll, cancellation, reduced motion and cleanup",()=>{
 for(const direction of ["rtl","ltr"]){
  let cb=null,now=0,reduce=false,allow=true;
  const listeners=new Map(),win={getComputedStyle:()=>({direction}),performance:{now:()=>now},requestAnimationFrame:f=>{cb=f;return 1},cancelAnimationFrame:()=>cb=null};
  const node={ownerDocument:{defaultView:win},dataset:{},isConnected:true,clientWidth:100,scrollWidth:260,scrollLeft:0,addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:k=>listeners.delete(k)};
  const r=createElasticReveal(node,{reduced:()=>reduce,allowed:()=>allow});
  const advance=n=>{now=n;const f=cb;cb=null;f?.(n);};
  r.play();advance(350);advance(1950);assert.equal(node.scrollLeft,direction==="rtl"?-160:160);
  listeners.get("pointerdown")();assert.equal(cb,null);assert.equal(node.dataset.elasticReveal,undefined);
  r.play();advance(2300);allow=false;advance(2400);assert.equal(node.scrollLeft,0);assert.equal(cb,null);
  allow=true;reduce=true;r.play();assert.equal(cb,null);
  r.dispose();assert.equal(listeners.size,0);
 }
});

test("edge cues track physical directions, endpoints and overscroll",()=>{
 assert.deepEqual(edgeState(0,300,100,true),{overflow:true,left:true,right:false,offset:0,distance:200});
 assert.deepEqual(edgeState(-90,300,100,true),{overflow:true,left:true,right:true,offset:90,distance:200});
 assert.deepEqual(edgeState(-240,300,100,true),{overflow:true,left:false,right:true,offset:200,distance:200});
 assert.deepEqual(edgeState(0,300,100,false),{overflow:true,left:false,right:true,offset:0,distance:200});
 assert.deepEqual(edgeState(250,300,100,false),{overflow:true,left:true,right:false,offset:200,distance:200});
 assert.deepEqual(edgeState(0,100,100,true),{overflow:false,left:false,right:false,offset:0,distance:0});
});
