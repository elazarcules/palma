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

/** Normalize modern native scrollLeft (RTL negative), including Safari bounce. */
export function edgeState(scrollLeft,scrollWidth,clientWidth,rtl=false){
 const distance=Math.max(0,scrollWidth-clientWidth),offset=clamp((rtl?-1:1)*scrollLeft,0,distance);
 const start=offset>2,end=distance-offset>2;
 return {overflow:distance>2,left:rtl?end:start,right:rtl?start:end,offset,distance};
}
/** Static discoverability is independent of optional one-shot motion. */
export function createEdgeReveal(node,{actionsHost=null,allowed=()=>true,onInteract=()=>{}}={}){
 const doc=node.ownerDocument,win=doc.defaultView,wrap=doc.createElement("div");wrap.className="palma-edge";node.before(wrap);wrap.append(node);
 let frame=null,disposed=false,actions=null,full=null,left=null,right=null,toggle=null;
 const state=()=>edgeState(node.scrollLeft,node.scrollWidth,node.clientWidth,win.getComputedStyle(node).direction==="rtl");
 const move=direction=>{onInteract();const st=state();if(!allowed()||!st[direction])return;node.scrollBy({left:(direction==="left"?-1:1)*Math.max(24,node.clientWidth-24),behavior:"instant"});schedule();};
 const key=e=>{if(e.target!==node||e.altKey||e.ctrlKey||e.metaKey||!allowed())return;const st=state();if(!st.overflow)return;
  if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();move(e.key==="ArrowLeft"?"left":"right");}
  else if(e.key==="Home"||e.key==="End"){e.preventDefault();onInteract();node.scrollLeft=e.key==="Home"?0:(win.getComputedStyle(node).direction==="rtl"?-1:1)*st.distance;schedule();}
 };
 function update(){
  frame=null;if(disposed)return;const visible=allowed()&&!node.hidden&&node.isConnected&&node.clientWidth>0,st=visible?state():{overflow:false,left:false,right:false};
  wrap.toggleAttribute("data-edge-ready",visible);
  wrap.toggleAttribute("data-edge-left",st.left);wrap.toggleAttribute("data-edge-right",st.right);
  if(actions){actions.hidden=!st.overflow;left.setAttribute("aria-disabled",String(!st.left));right.setAttribute("aria-disabled",String(!st.right));
   if(!st.overflow){full.hidden=true;full.textContent="";toggle.setAttribute("aria-expanded","false");}
   else if(!full.hidden)full.textContent=node.textContent;
  }
 }
 function schedule(){if(!disposed&&frame===null)frame=win.requestAnimationFrame(update);}
 if(actionsHost){
  actions=doc.createElement("div");actions.className="palma-edge-actions";actions.hidden=true;
  full=doc.createElement("p");full.className="palma-edge-full";full.dir="auto";full.hidden=true;
  function button(text,label,fn){const b=doc.createElement("button");b.type="button";b.className="quiet";b.textContent=text;b.setAttribute("aria-label",label);b.addEventListener("click",fn);return b;}
  right=button("›","גלילה ימינה",()=>move("right"));left=button("‹","גלילה שמאלה",()=>move("left"));
  toggle=button("שם מלא","הצגת השם המלא",()=>{if(!allowed())return;onInteract();full.hidden=!full.hidden;full.textContent=full.hidden?"":node.textContent;toggle.setAttribute("aria-expanded",String(!full.hidden));toggle.setAttribute("aria-label",full.hidden?"הצגת השם המלא":"הסתרת השם המלא");});
  toggle.dataset.edgeFull="";toggle.setAttribute("aria-expanded","false");actions.append(right,left,toggle);actionsHost.append(actions,full);
 }
 node.addEventListener("scroll",schedule,{passive:true});node.addEventListener("keydown",key);
 const resize=new win.ResizeObserver(schedule);resize.observe(node);
 const mutation=new win.MutationObserver(schedule);mutation.observe(node,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:["dir","hidden"]});
 const direction=new win.MutationObserver(schedule);direction.observe(doc.documentElement,{attributes:true,attributeFilter:["dir","lang"]});
 doc.fonts?.ready.then(schedule);schedule();
 function dispose(){disposed=true;if(frame!==null)win.cancelAnimationFrame(frame);resize.disconnect();mutation.disconnect();direction.disconnect();node.removeEventListener("scroll",schedule);node.removeEventListener("keydown",key);actions?.remove();full?.remove();wrap.replaceWith(node);}
 return {refresh:schedule,dispose};
}
