// Visual contracts only. No domain state, permissions, storage, submission or transport.
const profile=(level,adapter,gesture,token,neighbor,material)=>Object.freeze({level,adapter,gesture,token,neighbor,material});
export const BEHAVIOR_PROFILES=Object.freeze({
 reading:profile("L0","document",false,null,0,"solid"),
 control:profile("L1","inline",false,"--palma-control-motion",0,"solid"),
 navigation:profile("L1","navigation",false,"--palma-context-motion",0,"solid"),
 calendar:profile("L1","calendar",false,"--palma-control-motion",0,"solid"),
 attention:profile("L2","dialog",false,"--palma-panel",0,"solid"),
 card:profile("L2","card",true,"--palma-panel",12,"solid"),
 finance:profile("L2","context",true,"--palma-panel",6,"solid"),
 intake:profile("L2","context",true,"--palma-panel",6,"solid"),
 creation:profile("L2","context",true,"--palma-panel",6,"solid"),
 sheilta:profile("L2","context",true,"--palma-panel",12,"solid"),
 identity:profile("L3","identity",false,"--palma-panel",0,"solid"),
 signature:profile("L4","identity",false,"--palma-expressive-motion",0,"solid")
});
export function behaviorProfile(family,{neighbor,reason}={}){
 if(!Object.hasOwn(BEHAVIOR_PROFILES,family))throw new TypeError("Unknown surface family");
 const base=BEHAVIOR_PROFILES[family];
 if(neighbor===undefined)return base;
 // Only a more restrained choreography is allowed through this first override API.
 if(typeof reason!=="string"||!reason.trim()||!Number.isFinite(neighbor)||neighbor<0||neighbor>base.neighbor)throw new TypeError("Invalid behavior override");
 return Object.freeze({...base,neighbor,reason:reason.trim()});
}
export const SURFACE_MODES=Object.freeze(["docked","working","expanded"]);
export function surfaceMode(mode,action,{collapseTo="working"}={}){
 if(!SURFACE_MODES.includes(mode)||!["working","docked"].includes(collapseTo))throw new TypeError("Invalid visual state");
 switch(action){
  case "dock":return "docked";
  case "open":return "working";
  case "toggle-dock":return mode==="docked"?"working":"docked";
  case "toggle-expand":return mode==="expanded"?collapseTo:"expanded";
  default:throw new TypeError("Unknown visual action");
 }
}
// CSS absolute containing block is the untransformed padding box of the host.
// Callers must use a local, non-scrolling, non-transformed host.
export function logicalAnchor(host,slot,{borderLeft=0,borderTop=0,width,height,rtl=false}={}){
 if(![host?.left,host?.top,slot?.left,slot?.top,slot?.width,slot?.height,borderLeft,borderTop,width,height].every(Number.isFinite)||Math.min(slot.width,slot.height,width,height)<=0)return null;
 const left=slot.left-host.left-borderLeft,top=slot.top-host.top-borderTop;
 const right=width-left-slot.width,bottom=height-top-slot.height;
 // Never fabricate a fitted anchor when the actual slot extends outside its host.
 if(Math.min(left,top,right,bottom)<-1)return null;
 return Object.freeze({top:Math.max(0,top),start:Math.max(0,rtl?right:left),end:Math.max(0,rtl?left:right),bottom:Math.max(0,bottom)});
}

// Shared contract metadata and timing: existing surface adapters retain semantics.
export function applyBehaviorProfile(node,family){
 const p=behaviorProfile(family);
 node.dataset.surfaceFamily=family;node.dataset.surfaceAdapter=p.adapter;node.dataset.motionLevel=p.level;
 node.style.setProperty("--palma-surface-duration",p.token?"var("+p.token+")":"0ms");
 node.style.setProperty("--palma-neighbor-travel",p.neighbor+"px");
 return p;
}
export function parseSurfaceDuration(raw,fallback=180){
 const match=typeof raw==="string"?raw.trim().match(/^(\d+(?:\.\d+)?)(ms|s)$/):null;
 if(!match)return fallback;
 return Math.min(360,Number(match[1])*(match[2]==="s"?1000:1));
}
export function surfaceDuration(node,fallback=180){
 try{return parseSurfaceDuration(node.ownerDocument.defaultView.getComputedStyle(node).getPropertyValue("--palma-surface-duration"),fallback);}catch{return fallback;}
}
