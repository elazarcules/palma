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

// Geometry-only entry: a measured source informs a bounded translation, never a
// snapshot or scaling of the live document/form. Invalid/offscreen source settles.
export function anchoredEntryOffset(source,target,viewport,limit=18){
 if(![source?.left,source?.top,source?.width,source?.height,target?.left,target?.top,target?.width,target?.height,viewport?.width,viewport?.height,limit].every(Number.isFinite)||Math.min(source.width,source.height,target.width,target.height,viewport.width,viewport.height)<=0||limit<0)return null;
 if(source.left+source.width<=0||source.top+source.height<=0||source.left>=viewport.width||source.top>=viewport.height)return null;
 const dx=source.left+source.width/2-target.left-target.width/2,dy=source.top+source.height/2-target.top-target.height/2;
 const distance=Math.hypot(dx,dy);const scale=distance>0?Math.min(1,Math.min(limit,24)/distance):0;
 return Object.freeze({x:dx*scale,y:dy*scale});
}

// The decorative outline uses actual border boxes clipped to the visible layout
// viewport. No content or screenshots are copied into this geometry plan.
export function surfaceOutlinePlan(source,target,viewport){
 if(!anchoredEntryOffset(source,target,viewport))return null;
 const clip=r=>{
  const left=Math.max(0,r.left),top=Math.max(0,r.top),right=Math.min(viewport.width,r.left+r.width),bottom=Math.min(viewport.height,r.top+r.height);
  if(right-left<8||bottom-top<8)return null;
  return Object.freeze({left,top,width:right-left,height:bottom-top});
 };
 const from=clip(source),to=clip(target);
 if(!from||!to)return null;
 return Object.freeze({from,to});
}

// Attention is task intent, orthogonal to motion family and visual detent.
// One source of truth: attention semantics, presentation and Execute geometry.
export const ATTENTION_PROFILES=Object.freeze({
 browse:Object.freeze({modal:false,desktopHeight:"content",scrim:0}),
 inspect:Object.freeze({modal:false,desktopHeight:"context",scrim:0}),
 execute:Object.freeze({modal:true,desktopHeight:"viewport",scrim:.48})
});
export function attentionProfile(mode){
 if(!Object.hasOwn(ATTENTION_PROFILES,mode))throw new TypeError("Unknown attention mode");
 return ATTENTION_PROFILES[mode];
}
export const FOCUS_GEOMETRY=Object.freeze({desktopInset:12,workingWidth:480,expandedWidth:640,mobileWorking:.8,mobileExpanded:.96,shortHeight:440});
export function attentionPresentation(mode,{modal=attentionProfile(mode).modal}={}){
 const p=attentionProfile(mode);
 if(typeof modal!=="boolean"||mode==="execute"&&!modal||mode==="browse"&&modal)throw new TypeError("Invalid attention presentation");
 return Object.freeze({mode,modal,scrim:modal?ATTENTION_PROFILES.execute.scrim:p.scrim});
}
export function applyAttentionProfile(node,mode,options){
 const p=attentionPresentation(mode,options);
 node.dataset.attentionMode=mode;node.dataset.attentionPresentation=p.modal?"modal":"inline";
 const g=FOCUS_GEOMETRY,vars={"--palma-focus-scrim":String(p.scrim),"--palma-focus-inset":g.desktopInset+"px","--palma-focus-working-width":g.workingWidth+"px","--palma-focus-expanded-width":g.expandedWidth+"px","--palma-focus-mobile-working":String(g.mobileWorking),"--palma-focus-mobile-expanded":String(g.mobileExpanded)};
 for(const [name,value] of Object.entries(vars))node.style?.setProperty(name,value);
 return p;
}
