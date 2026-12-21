// Palma Elastic Reveal: one bounded, interruptible native scroll, never a marquee.
export const ELASTIC_REVEAL=Object.freeze({delay:350,hold:480,returnMs:650,minOut:650,maxOut:2400,pxPerSecond:100});
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function revealTiming(distance,delay=ELASTIC_REVEAL.delay){
 const out=clamp(distance/ELASTIC_REVEAL.pxPerSecond*1000,ELASTIC_REVEAL.minOut,ELASTIC_REVEAL.maxOut);
 return {delay,out,hold:ELASTIC_REVEAL.hold,back:ELASTIC_REVEAL.returnMs,total:delay+out+ELASTIC_REVEAL.hold+ELASTIC_REVEAL.returnMs};
}
export function revealProgress(elapsed,t){
 if(elapsed<=t.delay)return 0;
 let p=(elapsed-t.delay)/t.out;
 if(p<1)return p*p*(3-2*p);
 p=(elapsed-t.delay-t.out-t.hold)/t.back;
 if(p<=0)return 1;
 if(p>=1)return 0;
 // Critically damped arrival followed by one small, bounded recoil.
 if(p<.74)return Math.pow(1-p/.74,3);
 const bounce=(p-.74)/.26;
 return .035*Math.sin(Math.PI*bounce)**2;
}
export function createElasticReveal(node,{reduced=()=>false,allowed=()=>true}={}){
 const win=node.ownerDocument.defaultView;
 let frame=null,running=false,base=null,lastDistance=null;
 const distance=()=>Math.max(0,node.scrollWidth-node.clientWidth);
 const sign=()=>win.getComputedStyle(node).direction==="rtl"?-1:1;
 function stop({reset=false}={}){
  if(frame!==null)win.cancelAnimationFrame(frame);
  frame=null;running=false;base=null;lastDistance=null;
  if(reset)node.scrollLeft=0;
  delete node.dataset.elasticReveal;
 }
 function play({delay=ELASTIC_REVEAL.delay}={}){
  stop({reset:true});
  if(reduced()||!allowed()||!node.isConnected||!node.clientWidth||distance()<2)return;
  running=true;node.dataset.elasticReveal="pending";
  const start=win.performance.now();
  function tick(now){
   if(!running)return;
   if(reduced()||!allowed()||!node.isConnected||!node.clientWidth){stop({reset:true});return;}
   const elapsed=now-start;
   if(elapsed<delay){frame=win.requestAnimationFrame(tick);return;}
   const d=distance();
   if(d<2){stop({reset:true});return;}
   if(base===null){base=revealTiming(d,delay);lastDistance=d;node.dataset.elasticReveal="running";}
   // A resize/geometry change during active movement ends the preview instead of fighting it.
   if(Math.abs(d-lastDistance)>2){stop({reset:true});return;}
   node.scrollLeft=sign()*d*revealProgress(elapsed,base);
   if(elapsed>=base.total){stop({reset:true});return;}
   frame=win.requestAnimationFrame(tick);
  }
  frame=win.requestAnimationFrame(tick);
 }
 const interrupt=()=>stop();
 const key=e=>{if(["ArrowLeft","ArrowRight","Home","End","PageUp","PageDown","Tab","Enter"," "].includes(e.key))interrupt();};
 node.addEventListener("pointerdown",interrupt,{passive:true});
 node.addEventListener("touchstart",interrupt,{passive:true});
 node.addEventListener("wheel",interrupt,{passive:true});
 node.addEventListener("keydown",key);
 function dispose(){stop({reset:true});node.removeEventListener("pointerdown",interrupt);node.removeEventListener("touchstart",interrupt);node.removeEventListener("wheel",interrupt);node.removeEventListener("keydown",key);}
 return {play,stop,dispose};
}
