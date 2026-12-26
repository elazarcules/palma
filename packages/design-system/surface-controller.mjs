import {bindSurfaceDrag,animateVisual,cancelMotion} from "./flow.mjs";
import {behaviorProfile,applyBehaviorProfile,applyAttentionProfile,FOCUS_GEOMETRY,surfaceDuration,anchoredEntryOffset,surfaceOutlinePlan,logicalAnchor,SURFACE_MODES,surfaceMode} from "./surface-behavior.mjs";
const PREFIX="--palma-anchor-";
const KEYS=["top","start","end","bottom"];
function write(node,key,value){if(node.style.getPropertyValue(key)!==value)node.style.setProperty(key,value);}
export function measureSurfaceAnchor(host,slot){
 const win=host.ownerDocument.defaultView;
 if(!host.isConnected||!slot.getClientRects().length||!win)return null;
 return logicalAnchor(host.getBoundingClientRect(),slot.getBoundingClientRect(),{
  borderLeft:host.clientLeft,borderTop:host.clientTop,width:host.clientWidth,height:host.clientHeight,rtl:win.getComputedStyle(host).direction==="rtl"
 });
}
// One local group owns visual state; lab A/B can register two members. Real consumers
// should register a single live surface. No copies, snapshots, business callbacks or data.
export function createSurfaceController({family="card",mode="docked",onChange=()=>{},collapseTo=()=>"working"}={}){
 let current=mode,profile=behaviorProfile(family),familyName=family,owner=null,destroyed=false,suspended=false;
 if(!SURFACE_MODES.includes(current))throw new TypeError("Invalid visual mode");
 const entries=new Map();
 function protectedRoot(host){return ["privacy","locked"].includes(host.ownerDocument.documentElement.dataset.protection);}
 function allowed(e){return !destroyed&&!suspended&&profile.gesture&&!protectedRoot(e.host)&&!e.host.ownerDocument.hidden&&!e.handle.hidden;}
 function clearPreview(){for(const e of entries.values()){e.host.removeAttribute("data-dragging");e.host.style.removeProperty("--palma-surface-drag");}}
 function syncEntry(e){
  const {host,slot}=e;
  applyBehaviorProfile(host,familyName);
  host.dataset.surfaceMode=current;host.dataset.expanded=String(current==="expanded");host.dataset.docked=String(current==="docked"&&profile.adapter!=="identity");
  e.handle.setAttribute("aria-expanded",String(current==="expanded"));e.returnButton.setAttribute("aria-pressed",String(current!=="docked"));
  const rect=suspended||protectedRoot(host)?null:measureSurfaceAnchor(host,slot);
  host.dataset.anchorValid=String(!!rect);
  for(const k of KEYS){if(rect)write(host,PREFIX+k,rect[k]+"px");else host.style.removeProperty(PREFIX+k);}
 }
 function sync(){if(!destroyed)for(const e of entries.values())syncEntry(e);}
 function setMode(next,{notify=true}={}){
  if(!SURFACE_MODES.includes(next))throw new TypeError("Invalid visual mode");
  if(destroyed||suspended)return current;
  const changed=next!==current;current=next;sync();if(changed&&notify)onChange(current);return current;
 }
 function dispatch(action){return setMode(surfaceMode(current,action,{collapseTo:collapseTo()}));}
 function cancelGestures(){
  // Disposing Flow cancels any in-flight pointer capture and releases ownership.
  for(const e of entries.values()){e.unbind?.();e.unbind=null;}
  owner=null;clearPreview();
 }
 function bind(e){
  if(destroyed||suspended||e.unbind)return;
  const h=e.handle;
  const claim=event=>{if(event.isPrimary&&event.button===0&&allowed(e)&&!owner)owner=e;};
  const release=()=>{if(owner===e){owner=null;clearPreview();}};
  h.addEventListener("pointerdown",claim);
  const dispose=bindSurfaceDrag(h,{
   isOpen:()=>current==="expanded",allowed:()=>owner===e&&allowed(e),
   preview:offset=>{
    if(owner!==e||!allowed(e))return;
    for(const peer of entries.values()){
     const root=peer.host.ownerDocument.documentElement,win=peer.host.ownerDocument.defaultView;
     if(!peer.animate||root.dataset.motion==="reduce"||win.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)continue;
     peer.host.dataset.dragging="true";write(peer.host,"--palma-surface-drag",offset+"px");
    }
   },
   finish:commit=>{if(owner!==e)return;clearPreview();if(commit&&allowed(e))dispatch("toggle-expand");}
  });
  for(const type of ["pointerup","pointercancel","lostpointercapture"])h.addEventListener(type,release);
  e.unbind=()=>{dispose();h.removeEventListener("pointerdown",claim);for(const type of ["pointerup","pointercancel","lostpointercapture"])h.removeEventListener(type,release);release();};
 }
 function resetGestures(){cancelGestures();for(const e of entries.values())bind(e);}
 function setFamily(next){if(next===familyName)return;const p=behaviorProfile(next);cancelGestures();familyName=next;profile=p;sync();resetGestures();}
 function register({host,slot,handle,returnButton,surface,animate=true}){
  if(destroyed||entries.has(host)||![slot,handle,returnButton,surface].every(n=>n&&host.contains(n)))throw new TypeError("Invalid or duplicate surface registration");
  const e={host,slot,handle,returnButton,surface,animate},doc=host.ownerDocument,win=doc.defaultView;
  const toggle=()=>{if(allowed(e))dispatch("toggle-expand");};
  const dock=()=>{if(!suspended&&!protectedRoot(host)&&profile.adapter!=="identity"){resetGestures();dispatch("toggle-dock");}};
  const escape=event=>{if(event.key!=="Escape"||event.defaultPrevented||event.isComposing||current==="docked"||profile.adapter==="identity"||suspended||protectedRoot(host))return;event.preventDefault();resetGestures();dispatch("dock");returnButton.focus({preventScroll:true});};
  const refresh=()=>{resetGestures();sync();};
  const visibility=()=>{if(doc.hidden){cancelGestures();for(const a of surface.getAnimations?.({subtree:true})??[])try{a.finish();}catch{}}else resetGestures();};
  const media=win.matchMedia?.("(prefers-reduced-motion: reduce)");
  handle.addEventListener("click",toggle);returnButton.addEventListener("click",dock);surface.addEventListener("keydown",escape);
  win.addEventListener("resize",refresh);doc.addEventListener("visibilitychange",visibility);media?.addEventListener?.("change",refresh);
  const observer=typeof win.ResizeObserver==="function"?new win.ResizeObserver(()=>syncEntry(e)):null;
  observer?.observe(host);observer?.observe(slot);
  e.dispose=()=>{e.unbind?.();observer?.disconnect();handle.removeEventListener("click",toggle);returnButton.removeEventListener("click",dock);surface.removeEventListener("keydown",escape);win.removeEventListener("resize",refresh);doc.removeEventListener("visibilitychange",visibility);media?.removeEventListener?.("change",refresh);};
  entries.set(host,e);syncEntry(e);bind(e);
  return ()=>{if(entries.get(host)!==e)return;e.dispose();entries.delete(host);};
 }
 // Integration boundary: on lock/scope change the caller MUST remove protected DOM and
 // invalidate domain state synchronously. This method only shuts off visual work.
 function suspend(){suspended=true;cancelGestures();for(const e of entries.values())for(const a of e.surface.getAnimations?.({subtree:true})??[])try{a.cancel();}catch{}sync();}
 function resume(){if(destroyed)return;suspended=false;sync();resetGestures();}
 function destroy(){if(destroyed)return;cancelGestures();for(const e of entries.values())e.dispose();entries.clear();destroyed=true;}
 return Object.freeze({register,sync,setFamily,setMode,dispatch,resetGestures,suspend,resume,destroy,get mode(){return current;},get profile(){return profile;}});
}

// In-flow card adapter: dense lists use intrinsic layout instead of absolute
// anchors or scaling text. It shares the visual lifecycle but not domain state.
// Exactly one disclosed card per local group. No gesture on a scrolling list.
export function createInlineCardGroup({allowed=()=>true}={}){
 const members=new Map();
 let active=null,disposed=false;
 function valid(host){return !disposed&&host.isConnected&&allowed()&&!["privacy","locked"].includes(host.ownerDocument.documentElement.dataset.protection);}
 function register({host,toggle,detail}){
  if(disposed||members.has(host)||!host.contains(toggle)||!host.contains(detail)||!detail.id)throw new TypeError("Invalid inline card");
  applyBehaviorProfile(host,"card");host.dataset.surfaceAdapter="inline-card";applyAttentionProfile(host,"browse");
  const commit=mode=>{
   const open=mode==="expanded";
   if(!open&&detail.contains(host.ownerDocument.activeElement)&&valid(host))toggle.focus({preventScroll:true});
   host.dataset.surfaceMode=mode;host.dataset.expanded=String(open);applyAttentionProfile(host,open?"inspect":"browse");
   toggle.setAttribute("aria-expanded",String(open));detail.inert=!open;detail.setAttribute("aria-hidden",String(!open));
  };
  const controller=createSurfaceController({family:"card",collapseTo:()=>"docked",onChange:commit});
  toggle.setAttribute("aria-controls",detail.id);commit("docked");
  const close=()=>{controller.setMode("docked");if(active===host)active=null;};
  const click=()=>{
   if(!valid(host))return;
   if(controller.mode==="expanded"){close();return;}
   if(active&&active!==host)members.get(active)?.close();
   active=host;controller.dispatch("toggle-expand");
  };
  const escape=event=>{
   if(event.key!=="Escape"||event.defaultPrevented||event.isComposing||controller.mode!=="expanded"||!valid(host))return;
   event.preventDefault();event.stopPropagation();close();toggle.focus({preventScroll:true});
  };
  toggle.addEventListener("click",click);host.addEventListener("keydown",escape);
  const dispose=()=>{toggle.removeEventListener("click",click);host.removeEventListener("keydown",escape);controller.destroy();detail.inert=true;detail.setAttribute("aria-hidden","true");host.dataset.expanded="false";host.dataset.surfaceMode="docked";applyAttentionProfile(host,"browse");toggle.setAttribute("aria-expanded","false");};
  members.set(host,{close,dispose});
  return ()=>{if(!members.has(host))return;dispose();members.delete(host);if(active===host)active=null;};
 }
 function destroy(){if(disposed)return;disposed=true;for(const m of members.values())m.dispose();members.clear();active=null;}
 return Object.freeze({register,destroy});
}

// Shared modal action adapter. Native dialog provides modal focus containment.
// Domain state is external; geometry changes never advance a business step.
export function createActionSurface({dialog,panel,expand,close,allowed=()=>true,family="finance",onClose=()=>{}}){
 const doc=dialog.ownerDocument,win=doc.defaultView,viewport=win.visualViewport;
 let origin=null,disposed=false,unbind=null,session=false,outline=null,outlineAnimation=null,viewportFrame=null;
 const valid=()=>!disposed&&allowed()&&dialog.isConnected&&!["privacy","locked"].includes(doc.documentElement.dataset.protection);
 const controller=createSurfaceController({family,mode:"docked",collapseTo:()=>"working",onChange:sync});
 const media=win.matchMedia("(prefers-reduced-motion: reduce)");
 const reduced=()=>doc.documentElement.dataset.motion==="reduce"||media.matches;
 function sync(mode=controller.mode){
  applyBehaviorProfile(dialog,family);applyAttentionProfile(dialog,"execute");if(session&&dialog.open&&dialog.dataset.surfaceMode!==mode)dialog.dataset.surfaceTransition="true";
  dialog.dataset.surfaceMode=mode;
  expand.setAttribute("aria-expanded",String(mode==="expanded"));
  expand.textContent=mode==="expanded"?"כיווץ משטח":"הרחבת משטח";
 }
 function clear(){dialog.removeAttribute("data-dragging");dialog.style.removeProperty("--palma-surface-drag");}
 function stopOutline(){
  const a=outlineAnimation,n=outline;outlineAnimation=null;outline=null;
  try{a?.cancel();}catch{}n?.remove();
 }
 function startOutline(source,target){
  if(reduced()||win.matchMedia("(forced-colors: active)").matches)return false;
  const plan=surfaceOutlinePlan(source,target,{width:win.innerWidth,height:win.innerHeight});
  if(!plan)return false;
  const node=doc.createElement("div");node.className="palma-action-outline";node.setAttribute("aria-hidden","true");node.inert=true;
  const frame=(r,opacity)=>({left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px",opacity});
  Object.assign(node.style,frame(plan.to,0));dialog.append(node);outline=node;
  const a=animateVisual(node,[{...frame(plan.from,.7),borderRadius:"10px"},{offset:.65,opacity:.6},{...frame(plan.to,0),borderRadius:"16px"}],{duration:surfaceDuration(dialog,280),easing:"cubic-bezier(.2,.8,.2,1)",fill:"both"});
  if(!a){stopOutline();return false;}
  outlineAnimation=a;
  const release=()=>{if(outlineAnimation!==a)return;outlineAnimation=null;outline=null;node.remove();};
  a.addEventListener("finish",release,{once:true});a.addEventListener("cancel",release,{once:true});
  return true;
 }
 function geometry(){
  // Native accessibility zoom must not be mistaken for the software keyboard.
  // Keep the last stable geometry during pinch and recompute at normal scale.
  if(viewport&&Number.isFinite(viewport.scale)&&Math.abs(viewport.scale-1)>=.01)return;
  const visibleHeight=viewport&&Number.isFinite(viewport.height)&&viewport.height>0?Math.min(win.innerHeight,viewport.height):win.innerHeight;
  dialog.dataset.shortViewport=String(visibleHeight<=FOCUS_GEOMETRY.shortHeight);
  dialog.dataset.tinyViewport=String(visibleHeight<240);
  if(viewport&&Number.isFinite(viewport.height)&&viewport.height>0){
   write(dialog,"--palma-action-viewport",Math.floor(visibleHeight)+"px");
   write(dialog,"--palma-action-top",Math.max(0,Math.floor(viewport.offsetTop))+"px");
   write(dialog,"--palma-action-bottom",Math.max(0,Math.floor(win.innerHeight-visibleHeight-viewport.offsetTop))+"px");
  }else{dialog.style.removeProperty("--palma-action-viewport");dialog.style.removeProperty("--palma-action-top");dialog.style.removeProperty("--palma-action-bottom");}
 }
 function cleanup({restore=true,notify=true}={}){
  if(!session)return;
  session=false;if(viewportFrame!==null){win.cancelAnimationFrame(viewportFrame);viewportFrame=null;}unbind?.();unbind=null;clear();stopOutline();cancelMotion(panel);delete dialog.dataset.entryAnchor;delete dialog.dataset.surfaceTransition;
  controller.setMode("docked");const trigger=origin;origin=null;
  if(dialog.open)dialog.close();
  if(notify)onClose();
  if(restore&&valid()&&trigger?.isConnected&&!trigger.closest("[hidden],[inert]"))trigger.focus({preventScroll:true});
 }
 function closeSurface(options){cleanup(options);}
 function bind(){
  if(unbind||!session||!dialog.open)return;
  unbind=bindSurfaceDrag(expand,{isOpen:()=>controller.mode==="expanded",allowed:()=>valid()&&dialog.open,
   preview:offset=>{stopOutline();cancelMotion(panel);if(reduced())return;dialog.dataset.dragging="true";write(dialog,"--palma-surface-drag",offset+"px");},
   finish:commit=>{clear();if(commit&&valid()&&dialog.open)controller.dispatch("toggle-expand");}});
 }
 function open(trigger){
  if(!valid()||dialog.open||session||doc.hidden||doc.querySelector("dialog[open]"))return false;
  const source=trigger?.isConnected?trigger.getBoundingClientRect():null;
  geometry();origin=trigger;controller.setMode("working");
  try{dialog.showModal();}catch{origin=null;controller.setMode("docked");return false;}
  session=true;bind();
  // One entrance per session, separate from the live drag transform.
  // No CSS animation restart when a pointer is released.
  const target=dialog.getBoundingClientRect(),offset=anchoredEntryOffset(source,target,{width:win.innerWidth,height:win.innerHeight});
  dialog.dataset.entryAnchor=offset?"measured":"fallback";
  if(!startOutline(source,target))animateVisual(panel,[{transform:"translateY(6px)"},{transform:"none"}],{duration:surfaceDuration(dialog,280),easing:"cubic-bezier(.2,.8,.2,1)"});
  return true;
 }
 const toggle=()=>{if(valid()&&dialog.open){stopOutline();cancelMotion(panel);controller.dispatch("toggle-expand");}};
 const dismiss=()=>closeSurface();
 const cancel=e=>{e.preventDefault();closeSurface();};
 const externalClose=()=>{if(!dialog.open)cleanup();};
 const background=()=>{if(doc.hidden)closeSurface({restore:false});};
 const changed=()=>{
  if(!session)return;
  delete dialog.dataset.surfaceTransition;
  if(viewportFrame!==null)return;
  viewportFrame=win.requestAnimationFrame(()=>{
   viewportFrame=null;if(!session)return;
   unbind?.();unbind=null;clear();stopOutline();cancelMotion(panel);geometry();bind();
   if(dialog.dataset.shortViewport!=="true"||dialog.dataset.tinyViewport==="true"||(viewport&&Number.isFinite(viewport.scale)&&Math.abs(viewport.scale-1)>=.01))return;
   const field=doc.activeElement,body=panel.querySelector(".palma-action-content");
   if(!body?.contains(field)||!field.matches("input,textarea,select,[contenteditable=true]"))return;
   const bounds=body.getBoundingClientRect(),rect=field.getBoundingClientRect();
   if(rect.bottom>bounds.bottom-4)body.scrollTop+=rect.bottom-bounds.bottom+4;
   else if(rect.top<bounds.top+4)body.scrollTop-=bounds.top+4-rect.top;
  });
 };
 const motionChanged=()=>{if(!reduced()&&!win.matchMedia("(forced-colors: active)").matches)return;unbind?.();unbind=null;clear();stopOutline();cancelMotion(panel);bind();};
 const interrupt=()=>stopOutline();dialog.addEventListener("pointerdown",interrupt,true);dialog.addEventListener("keydown",interrupt,true);
 expand.addEventListener("click",toggle);close.addEventListener("click",dismiss);dialog.addEventListener("cancel",cancel);dialog.addEventListener("close",externalClose);
 doc.addEventListener("visibilitychange",background);win.addEventListener("resize",changed);
 viewport?.addEventListener("resize",changed);viewport?.addEventListener("scroll",changed);
 media.addEventListener?.("change",motionChanged);
 const forced=win.matchMedia("(forced-colors: active)");forced.addEventListener?.("change",motionChanged);
 const observer=typeof win.MutationObserver==="function"?new win.MutationObserver(motionChanged):null;
 observer?.observe(doc.documentElement,{attributes:true,attributeFilter:["data-motion"]});
 sync();
 function destroy(){if(disposed)return;closeSurface({restore:false,notify:false});disposed=true;unbind?.();clear();stopOutline();controller.destroy();observer?.disconnect();forced.removeEventListener?.("change",motionChanged);dialog.removeEventListener("pointerdown",interrupt,true);dialog.removeEventListener("keydown",interrupt,true);expand.removeEventListener("click",toggle);close.removeEventListener("click",dismiss);dialog.removeEventListener("cancel",cancel);dialog.removeEventListener("close",externalClose);doc.removeEventListener("visibilitychange",background);win.removeEventListener("resize",changed);viewport?.removeEventListener("resize",changed);viewport?.removeEventListener("scroll",changed);media.removeEventListener?.("change",motionChanged);}
 return Object.freeze({open,close:closeSurface,destroy});
}

// Stable semantic frame for a transaction: identity, scrollable task, action dock.
export function mountExecuteFrame(panel,tools,title){
 const doc=panel.ownerDocument,create=(tag,cls)=>{const n=doc.createElement(tag);n.className=cls;return n;};
 const head=create("div","palma-action-head"),content=create("div","palma-action-content"),dock=create("div","palma-action-dock");
 head.append(tools,title);dock.setAttribute("role","group");dock.setAttribute("aria-label","פעולות הטופס");
 panel.append(head,content,dock);return {content,dock};
}

// Read-only review adapter for an existing explicit domain action. No new domain
// store, implicit execution, or state change on an expansion/close gesture.
export function mountActionReview(root,{family,allowed=()=>true,idPrefix="palma-review"}){
 const doc=root.ownerDocument,el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const dialog=el("dialog",undefined,"palma-action-dialog"),panel=el("section",undefined,"palma-action-panel");
 const tools=el("div",undefined,"palma-action-tools"),expand=el("button","הרחבת משטח","quiet palma-action-grip"),close=el("button","ביטול","quiet");
 expand.type=close.type="button";tools.append(expand,close);
 const title=el("h2");title.id=idPrefix+"-title";title.tabIndex=-1;dialog.setAttribute("aria-labelledby",title.id);
 const {content,dock}=mountExecuteFrame(panel,tools,title);dialog.append(panel);root.append(dialog);
 let pending=null,disposed=false,committing=false;
 const valid=()=>!disposed&&allowed()&&root.isConnected;
 const clear=()=>{pending=null;title.textContent="";content.replaceChildren();dock.replaceChildren();};
 const surface=createActionSurface({dialog,panel,expand,close,family,allowed:valid,onClose:clear});
 function open(trigger,{heading,notice,fields,confirmLabel,commit}){
  if(!valid()||dialog.open||committing||typeof commit!=="function")return false;
  pending=commit;title.textContent=heading;content.replaceChildren(el("p",notice,"muted"));
  const facts=el("dl",undefined,"palma-action-review-facts");
  for(const [label,value] of fields){const row=el("div");row.append(el("dt",label),el("dd",value));facts.append(row);}
  const status=el("p",undefined,"muted");status.setAttribute("role","status");
  const confirm=el("button",confirmLabel,"primary");confirm.type="button";
  confirm.addEventListener("click",()=>{
   if(!valid()||!dialog.open||!pending||committing)return;
   committing=true;confirm.disabled=true;
   // A synchronous domain callback returns the next route only after a successful
   // model mutation. On failure leave the review visible; no automatic retry.
   let next;try{next=pending();}catch{next=null;}
   if(typeof next!=="function"){pending=null;status.textContent="לא ניתן להשלים את הפעולה. סגור ובדוק את ההקשר מחדש.";committing=false;return;}
   surface.close({restore:false});committing=false;next();
  });
  content.append(facts,status);dock.replaceChildren(confirm);
  if(!surface.open(trigger)){clear();return false;}
  title.focus({preventScroll:true});return true;
 }
 function destroy(){if(disposed)return;disposed=true;surface.destroy();clear();dialog.remove();}
 return Object.freeze({open,destroy});
}
