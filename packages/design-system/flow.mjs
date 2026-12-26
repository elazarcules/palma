import {surfaceDuration} from "./surface-behavior.mjs";
// Visual-only utilities. Never delay ready content or capture old sensitive frames.
export function skeleton(root,{label="טוען מידע",delay=120}={}){
 const doc=root.ownerDocument;root.setAttribute("aria-busy","true");let active=true,node;
 const timer=setTimeout(()=>{if(!active)return;node=doc.createElement("div");node.className="palma-skeleton";node.setAttribute("aria-hidden","true");for(let i=0;i<4;i++)node.append(doc.createElement("span"));root.append(node);},delay);
 return ()=>{if(!active)return;active=false;clearTimeout(timer);node?.remove();root.removeAttribute("aria-busy");};
}
const reduced=()=>globalThis.document?.documentElement?.dataset.motion==="reduce"||(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches??true);
const glideTargets=new WeakMap();
export function glide(nav,{animate=true}={}){
 const selected=nav.querySelector('[aria-current="page"]');let mark=nav.querySelector(".palma-glide-marker");
 if(!mark){mark=nav.ownerDocument.createElement("span");mark.className="palma-glide-marker";mark.setAttribute("aria-hidden","true");nav.prepend(mark);}
 if(!selected||!nav.getClientRects().length){mark.hidden=true;cancelMotion(mark);glideTargets.delete(nav);return;}
 const prev=mark.hidden?null:mark.getBoundingClientRect(),base=nav.getBoundingClientRect(),target=selected.getBoundingClientRect();
 const x=target.left-base.left,y=target.top-base.top,prior=glideTargets.get(nav),changed=prior?.selected!==selected;
 const next={selected,x,y,w:target.width,h:target.height};
 if(!mark.hidden&&prior&&Object.keys(next).every(k=>k==="selected"?next[k]===prior[k]:Math.abs(next[k]-prior[k])<.5)){if(!animate)cancelMotion(mark);return;}
 glideTargets.set(nav,next);cancelMotion(mark);mark.hidden=false;mark.style.width=target.width+"px";mark.style.height=target.height+"px";mark.style.transform="translate("+x+"px,"+y+"px)";
 if(changed&&animate&&!reduced()&&prev?.width&&mark.animate&&Math.max(Math.abs(prev.left-target.left),Math.abs(prev.top-target.top),Math.abs(prev.width-target.width),Math.abs(prev.height-target.height))>1){const dx=prev.left-base.left,dy=prev.top-base.top;animateVisual(mark,[{transform:"translate("+dx+"px,"+dy+"px)",width:prev.width+"px",height:prev.height+"px"},{transform:mark.style.transform,width:mark.style.width,height:mark.style.height}],{duration:nav.dataset?.surfaceFamily?surfaceDuration(nav,240):240,easing:"cubic-bezier(.2,.8,.2,1)"});}
}
export function reveal(root,{animate=true}={}){return motionEnter(root,"page",{animate});}
export function cancelMotion(root){try{for(const a of root?.getAnimations?.({subtree:true})??[]){try{a.cancel();}catch{ /* visual cleanup is best effort */ }}}catch{ /* unsupported animation enumeration */ }}
// The semantic DOM must already be committed before calling this optional effect.
export function animateVisual(node,frames,timing){try{if(!mayAnimate(node))return null;return node.animate(frames,timing)??null;}catch{return null;}}

/** Enhance an existing native input. Must be placed inside its original label. */
export function motionControl(input,kind=input.type){
 if(!["switch","checkbox","radio"].includes(kind)||input.type!==(kind==="radio"?"radio":"checkbox"))throw new TypeError("Unsupported native control");
 const doc=input.ownerDocument,root=doc.createElement("span"),visual=doc.createElement("span");
 root.className="palma-control";root.dataset.kind=kind;input.classList.add("palma-control-input");
 if(kind==="switch")input.setAttribute("role","switch");
 visual.className="palma-control-visual";visual.setAttribute("aria-hidden","true");
 if(kind==="checkbox"){
  const ns="http://www.w3.org/2000/svg",svg=doc.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 20 20");
  for(const [cls,d] of [["palma-check-stroke","M4 10l4 4 8-9"],["palma-mixed-stroke","M5 10h10"]]){
   const p=doc.createElementNS(ns,"path");p.setAttribute("class",cls);p.setAttribute("d",d);p.setAttribute("pathLength","1");svg.append(p);
  }visual.append(svg);
 }
 root.append(input,visual);return root;
}

/* P1 local entrance recipes. No exit snapshots, delayed focus or delayed content. */
export const FLOW_RECIPES=Object.freeze(Object.fromEntries(Object.entries({
 page:{token:"--palma-feedback",ms:140,offset:2},
 menu:{token:"--palma-menu-motion",ms:180,offset:4},
 context:{token:"--palma-context-motion",ms:240,offset:4},
 surface:{token:"--palma-panel",ms:280,offset:6},
 notice:{token:"--palma-menu-motion",ms:180,offset:2},
 result:{token:"--palma-feedback",ms:140,offset:0}
}).map(([name,r])=>[name,Object.freeze(r)])));
const localMotion=new WeakMap();
export function cancelEnter(node){const a=localMotion.get(node);if(a){localMotion.delete(node);try{a.cancel();}catch{}}}
export function motionEnter(node,kind="context",{animate=true}={}){
 cancelEnter(node);
 const recipe=FLOW_RECIPES[kind],doc=node.ownerDocument,win=doc?.defaultView;
 if(!recipe||!animate||!node.isConnected||doc.hidden||node.closest("[hidden]")||!node.getClientRects().length||!node.animate||!win||doc.documentElement.dataset.motion==="reduce"||win.matchMedia("(prefers-reduced-motion: reduce)").matches)return null;
 const style=win.getComputedStyle(node),raw=style.getPropertyValue(recipe.token).trim(),n=parseFloat(raw),ms=Number.isFinite(n)&&n>0?(raw.endsWith("ms")?n:raw.endsWith("s")?n*1000:recipe.ms):recipe.ms;
 const a=animateVisual(node,[{opacity:.86,transform:recipe.offset?"translateY("+recipe.offset+"px)":"none"},{opacity:1,transform:"none"}],{duration:node.dataset?.surfaceFamily?surfaceDuration(node,Math.min(ms,360)):Math.min(ms,360),easing:style.getPropertyValue("--palma-motion-ease").trim()||"cubic-bezier(.2,.8,.2,1)"});
 if(!a)return null;localMotion.set(node,a);const release=()=>{if(localMotion.get(node)===a)localMotion.delete(node);};a.addEventListener("finish",release,{once:true});a.addEventListener("cancel",release,{once:true});return a;
}

/* FL-02/09: one bounded route score; ready DOM is never hidden or duplicated. */
export function routeMotionPlan(count,direction=1){
 return Array.from({length:Math.max(0,Math.min(4,Math.floor(Number(count)||0)))},(_,i)=>Object.freeze({x:i===0?Math.sign(direction)*10:0,y:i===0?0:8,delay:i*24,duration:i===0?240:Math.min(240,320-i*24)}));
}
function mayAnimate(node){
 const doc=node?.ownerDocument,win=doc?.defaultView;
 return !!(win&&node?.isConnected&&!doc.hidden&&doc.documentElement.dataset.protection!=="privacy"&&doc.documentElement.dataset.protection!=="locked"&&doc.documentElement.dataset.motion!=="reduce"&&!win.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches&&typeof node.animate==="function"&&node.getClientRects().length&&!node.closest("[hidden]"));
}
export function choreographRoute(root,{direction=1,animate=true,anchor=null}={}){
 cancelMotion(root);
 if(!animate||!mayAnimate(root))return [];
 // An anchored continuity cue already owns this transition. Reading routes and
 // focused content must remain still; semantic state and focus are already live.
 if(anchor||root.closest("[data-route-family=reading]"))return [];
 const focused=root.ownerDocument.activeElement;
 const nodes=[...root.children].filter(e=>e.matches(".palma-page-heading,.palma-fluid-today,.palma-fluid-agenda-slot,.section-title,.panel,.matter-workspace,.pt-shell,.sheilta,.pf-shell,.metrics,.palma-template-grid")&&e.getClientRects().length&&!e.matches("[data-section-kind=reading]")&&(!focused||e!==focused&&!e.contains(focused))).slice(0,4);
 const sign=root.ownerDocument.documentElement.dir==="rtl"?-1:1;
 return routeMotionPlan(nodes.length,direction*sign).map((r,i)=>{
  const node=nodes[i];
  const a=animateVisual(node,[{opacity:.94,transform:"translate("+r.x+"px,"+r.y+"px)"},{opacity:1,transform:"none"}],{duration:r.duration,delay:r.delay,fill:"backwards",easing:"cubic-bezier(.2,.8,.2,1)"});
  return a;
 }).filter(Boolean);
}
/* FL-04: safe geometry only. A live node can move; no old view/snapshot layer. */
export function morphSurface(node,from,to,{animate=true}={}){
 if(!animate||!mayAnimate(node)||![from?.x,from?.y,from?.width,from?.height,to?.x,to?.y,to?.width,to?.height].every(Number.isFinite)||Math.min(from.width,from.height,to.width,to.height)<=0)return null;
 cancelMotion(node);
 const clamp=n=>Math.max(.35,Math.min(1.3,n));
 return animateVisual(node,[{transformOrigin:"top left",transform:"translate("+(from.x-to.x)+"px,"+(from.y-to.y)+"px) scale("+clamp(from.width/to.width)+","+clamp(from.height/to.height)+")"},{transformOrigin:"top left",transform:"none"}],{duration:280,easing:"cubic-bezier(.2,.8,.2,1)"});
}
/* FL-06: direct vertical manipulation with a deliberate release detent. */
export function surfaceDrag(dx,dy,open){
 const x=Number.isFinite(dx)?dx:0,y=Number.isFinite(dy)?dy:0;
 if(Math.abs(x)<8&&Math.abs(y)<8)return {axis:"pending",offset:0,commit:false};
 if(Math.abs(x)>Math.abs(y)*.9)return {axis:"cancel",offset:0,commit:false};
 const travel=Math.max(0,open?y:-y),offset=(open?1:-1)*Math.min(140,Math.min(travel,80)*.8+Math.max(0,travel-80)*.24);
 return {axis:"vertical",offset:travel===0?0:offset,commit:travel>=72};
}
export function bindSurfaceDrag(handle,{isOpen,allowed,preview,finish}){
 let active=null,suppressUntil=0;
 const win=handle.ownerDocument.defaultView;
 function end(event,cancelled=false){
  if(!active||event&&event.pointerId!==active.id)return;
  // Coalesced pointer input can omit the last move. Sample the release,
  // but never revive a gesture that was already rejected horizontally.
  if(!cancelled&&event&&allowed()&&active.result.axis!=="cancel"&&Number.isFinite(event.clientX)&&Number.isFinite(event.clientY))sample(event);
  const g=active;active=null;
  const moved=g.claimed||g.result.axis!=="pending";if(moved||cancelled)suppressUntil=performance.now()+500;
  try{
   if(moved||cancelled)finish(!cancelled&&allowed()&&g.result.axis==="vertical"&&g.result.commit,g.result.offset);
  }finally{
   if(handle.hasPointerCapture?.(g.id))handle.releasePointerCapture(g.id);
  }
 }
 function down(e){if(!e.isPrimary||e.button!==0||!allowed())return;end(null,true);suppressUntil=0;active={id:e.pointerId,x:e.clientX,y:e.clientY,open:isOpen(),result:{axis:"pending",offset:0,commit:false}};try{handle.setPointerCapture(e.pointerId);}catch{}}
 function sample(e){const r=surfaceDrag(e.clientX-active.x,e.clientY-active.y,active.open);if(r.axis!=="pending")active.claimed=true;active.result=r;return r;}
 function move(e){if(!active||e.pointerId!==active.id)return;if(!allowed()){end(e,true);return;}if(active.result.axis==="cancel")return;const r=sample(e);if(r.axis==="vertical")preview(r.offset,r.commit);else if(active.claimed)preview(0,false);}
 const up=e=>end(e),cancel=e=>end(e,true),reset=()=>end(null,true);
 function click(e){if(e.detail!==0&&performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}}
 handle.addEventListener("pointerdown",down);handle.addEventListener("pointermove",move);handle.addEventListener("pointerup",up);handle.addEventListener("pointercancel",cancel);handle.addEventListener("lostpointercapture",cancel);handle.addEventListener("click",click,true);win.addEventListener("resize",reset);handle.ownerDocument.addEventListener("visibilitychange",reset);
 return ()=>{reset();handle.removeEventListener("pointerdown",down);handle.removeEventListener("pointermove",move);handle.removeEventListener("pointerup",up);handle.removeEventListener("pointercancel",cancel);handle.removeEventListener("lostpointercapture",cancel);handle.removeEventListener("click",click,true);win.removeEventListener("resize",reset);handle.ownerDocument.removeEventListener("visibilitychange",reset);};
}

// FL-04/07: a geometry-only continuity cue, never a snapshot or a copy of content.
export const CONTINUITY_RECIPES=Object.freeze({
 unfold:Object.freeze({duration:280,ease:"cubic-bezier(.2,.8,.2,1)"}),
 bloom:Object.freeze({duration:280,ease:"cubic-bezier(.2,.8,.2,1)"}),
 settle:Object.freeze({duration:240,ease:"cubic-bezier(.2,.8,.2,1)"})
});
export function visibleGeometry(rect,width,height){
 if(![rect?.x,rect?.y,rect?.width,rect?.height,width,height].every(Number.isFinite)||rect.width<=0||rect.height<=0||width<=0||height<=0)return null;
 const x=Math.max(0,rect.x),y=Math.max(0,rect.y),r=Math.min(width,rect.x+rect.width),b=Math.min(height,rect.y+rect.height);
 if(r-x<8||b-y<8)return null;
 return Object.freeze({x,y,width:r-x,height:b-y});
}
export function captureContinuity(node){
 try{if(!mayAnimate(node))return null;const w=node.ownerDocument.defaultView;
 const r=visibleGeometry(node.getBoundingClientRect(),w.innerWidth,w.innerHeight);if(!r)return null;const radius=parseFloat(w.getComputedStyle(node).borderTopLeftRadius);return Object.freeze({...r,radius:Number.isFinite(radius)?Math.max(0,Math.min(radius,r.width/2,r.height/2)):0});}catch{return null;}
}
// One bounded decorative surface changes actual geometry, rather than stretching its border.
export function continuityFrames(from,to){
 const frame=(r,opacity,offset)=>({left:r.x+"px",top:r.y+"px",width:r.width+"px",height:r.height+"px",borderRadius:Math.max(0,Math.min(r.radius??12,r.width/2,r.height/2))+"px",opacity,offset});
 return [frame(from,.95,0),frame(to,.95,.84),frame(to,0,1)];
}
export function createContinuity(doc){
 let active=null;
 function cancel(){
  const previous=active;active=null;if(!previous)return;
  clearTimeout(previous.timer);try{previous.animation?.cancel();}catch{}previous.node.remove();
 }
 function play(from,target,kind="unfold"){
  cancel();
  const recipe=CONTINUITY_RECIPES[kind],to=captureContinuity(target),win=doc.defaultView;
  const clipped=visibleGeometry(from,win.innerWidth,win.innerHeight),origin=clipped?{...clipped,radius:from.radius}:null;
  if(!recipe||!origin||!to||target.ownerDocument!==doc||win.matchMedia?.("(forced-colors: active)")?.matches)return false;
  if(Math.abs(origin.x-to.x)+Math.abs(origin.y-to.y)+Math.abs(origin.width-to.width)+Math.abs(origin.height-to.height)<4)return false;
  const node=doc.createElement("div");node.className="palma-continuity-cue";node.setAttribute("aria-hidden","true");node.inert=true;
  // No identifiers, text, images, old DOM, or business state are copied into the cue.
  Object.assign(node.style,{left:to.x+"px",top:to.y+"px",width:to.width+"px",height:to.height+"px"});doc.body.append(node);
  const animation=animateVisual(node,continuityFrames(origin,to),{duration:recipe.duration,easing:recipe.ease,fill:"both"});
  if(!animation){node.remove();return false;}
  const state={node,animation,timer:null};active=state;
  const finish=()=>{if(active===state)cancel();};animation.addEventListener("finish",finish,{once:true});animation.addEventListener("cancel",finish,{once:true});
  state.timer=setTimeout(finish,recipe.duration+80);return true;
 }
 return Object.freeze({play,cancel});
}

// Ephemeral bounded journey stack. Route identity is exact, not inferred from labels.
export function createReturnTrail(){
 const frames=[];const same=(a,b)=>!!(a&&b&&a.scope===b.scope&&a.page===b.page&&a.matter===b.matter&&a.comparison===b.comparison);
 const route=r=>Object.freeze({scope:r.scope,page:r.page,matter:r.matter??null,comparison:r.comparison??null});
 const clear=()=>{frames.length=0;};
 function parent(current){const last=frames.at(-1);return last&&same(last.to,current)?last.from:null;}
 function navigate(from,to,anchor=null){
  if(!from||!to||from.scope!==to.scope){clear();return null;}
  if(same(from,to))return null;
  const last=frames.at(-1);
  if(last&&same(last.to,from)&&same(last.from,to))return frames.pop();
  if(!anchor||typeof anchor.key!=="string"||!anchor.key){clear();return null;}
  if(last&&!same(last.to,from))clear();
  if(frames.length>=4)frames.shift();
  frames.push(Object.freeze({from:route(from),to:route(to),key:anchor.key,scroll:Number.isFinite(anchor.scroll)?Math.max(0,anchor.scroll):0}));
  return null;
 }
 return Object.freeze({navigate,parent,clear});
}
