import {bindSurfaceDrag} from "./flow.mjs";
import {behaviorProfile,logicalAnchor,SURFACE_MODES,surfaceMode} from "./surface-behavior.mjs";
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
  host.dataset.surfaceFamily=familyName;host.dataset.surfaceAdapter=profile.adapter;host.dataset.motionLevel=profile.level;
  host.dataset.surfaceMode=current;host.dataset.expanded=String(current==="expanded");host.dataset.docked=String(current==="docked"&&profile.adapter!=="identity");
  write(host,"--palma-surface-duration",profile.token?"var("+profile.token+")":"0ms");
  write(host,"--palma-neighbor-travel",profile.neighbor+"px");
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
  const p=behaviorProfile("card");
  host.dataset.surfaceFamily="card";host.dataset.surfaceAdapter="inline-card";host.dataset.motionLevel=p.level;
  write(host,"--palma-surface-duration","var("+p.token+")");
  const commit=mode=>{
   const open=mode==="expanded";
   if(!open&&detail.contains(host.ownerDocument.activeElement)&&valid(host))toggle.focus({preventScroll:true});
   host.dataset.surfaceMode=mode;host.dataset.expanded=String(open);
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
  const dispose=()=>{toggle.removeEventListener("click",click);host.removeEventListener("keydown",escape);controller.destroy();detail.inert=true;detail.setAttribute("aria-hidden","true");host.dataset.expanded="false";host.dataset.surfaceMode="docked";toggle.setAttribute("aria-expanded","false");};
  members.set(host,{close,dispose});
  return ()=>{if(!members.has(host))return;dispose();members.delete(host);if(active===host)active=null;};
 }
 function destroy(){if(disposed)return;disposed=true;for(const m of members.values())m.dispose();members.clear();active=null;}
 return Object.freeze({register,destroy});
}

// Shared modal action adapter. Native dialog provides modal focus containment.
// Domain state is external; geometry changes never advance a business step.
export function createActionSurface({dialog,panel,expand,close,allowed=()=>true,family="finance",onClose=()=>{}}){
 const doc=dialog.ownerDocument,win=doc.defaultView;
 let origin=null,disposed=false,unbind=null;
 const valid=()=>!disposed&&allowed()&&dialog.isConnected&&!["privacy","locked"].includes(doc.documentElement.dataset.protection);
 const controller=createSurfaceController({family,mode:"docked",collapseTo:()=>"working",onChange:sync});
 function sync(mode=controller.mode){
  dialog.dataset.surfaceFamily=family;dialog.dataset.surfaceMode=mode;dialog.dataset.motionLevel=controller.profile.level;
  write(dialog,"--palma-surface-duration","var("+controller.profile.token+")");
  expand.setAttribute("aria-expanded",String(mode==="expanded"));
  expand.textContent=mode==="expanded"?"כיווץ משטח":"הרחבת משטח";
 }
 function clear(){dialog.removeAttribute("data-dragging");dialog.style.removeProperty("--palma-surface-drag");}
 function closeSurface({restore=true,notify=true}={}){
  if(!dialog.open)return;
  unbind?.();unbind=null;clear();controller.setMode("docked");dialog.close();
  if(notify)onClose();
  if(restore&&valid()&&origin?.isConnected)origin.focus({preventScroll:true});
  origin=null;
 }
 function open(trigger){
  if(!valid()||dialog.open)return false;
  origin=trigger;controller.setMode("working");dialog.showModal();
  unbind=bindSurfaceDrag(expand,{isOpen:()=>controller.mode==="expanded",allowed:()=>valid()&&dialog.open,
   preview:offset=>{if(doc.documentElement.dataset.motion==="reduce"||win.matchMedia("(prefers-reduced-motion: reduce)").matches)return;dialog.dataset.dragging="true";write(dialog,"--palma-surface-drag",offset+"px");},
   finish:commit=>{clear();if(commit&&valid()&&dialog.open)controller.dispatch("toggle-expand");}});
  return true;
 }
 const toggle=()=>{if(valid()&&dialog.open)controller.dispatch("toggle-expand");};
 const dismiss=()=>closeSurface();
 const cancel=e=>{e.preventDefault();closeSurface();};
 const background=()=>{if(doc.hidden)closeSurface({restore:false});};
 const changed=()=>{clear();};
 expand.addEventListener("click",toggle);close.addEventListener("click",dismiss);dialog.addEventListener("cancel",cancel);
 doc.addEventListener("visibilitychange",background);win.addEventListener("resize",changed);
 const media=win.matchMedia("(prefers-reduced-motion: reduce)");media.addEventListener?.("change",changed);
 sync();
 function destroy(){if(disposed)return;closeSurface({restore:false,notify:false});disposed=true;unbind?.();clear();controller.destroy();expand.removeEventListener("click",toggle);close.removeEventListener("click",dismiss);dialog.removeEventListener("cancel",cancel);doc.removeEventListener("visibilitychange",background);win.removeEventListener("resize",changed);media.removeEventListener?.("change",changed);}
 return Object.freeze({open,close:closeSurface,destroy});
}
