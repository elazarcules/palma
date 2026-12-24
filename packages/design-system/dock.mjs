// A UI-only two-detent gesture. No business action is dispatched by dragging.
export function dockDrag(dx,dy){
 if(Math.abs(dx)>=10&&Math.abs(dx)>Math.abs(dy))return "cancel";
 if(Math.abs(dy)>=10&&Math.abs(dy)>Math.abs(dx))return "vertical";
 return "pending";
}
export function dockDetent(open,dy,cancelled=false){
 if(cancelled)return open;
 return open?dy<48:dy<=-48;
}
export function bindDockGrip(button,{isOpen,canStart,preview,settle,toggle}){
 let active=null,swallow=false;
 function finish(e,cancelled){
  if(!active||e.pointerId!==active.id)return;
  const a=active;active=null;
  swallow=a.axis!=="pending"||cancelled;
  if(!cancelled&&a.axis==="vertical"&&canStart())settle(dockDetent(a.open,a.dy),{fromDrag:true});
  else preview(null);
  if(button.hasPointerCapture?.(a.id))button.releasePointerCapture(a.id);
 }
 button.addEventListener("pointerdown",e=>{
  if(active){finish({pointerId:active.id},true);return;}
  if(!e.isPrimary||e.button!==0||!canStart())return;
  swallow=false;active={id:e.pointerId,x:e.clientX,y:e.clientY,dy:0,axis:"pending",open:isOpen()};
  button.setPointerCapture(e.pointerId);
 });
 button.addEventListener("pointermove",e=>{
  if(!active||active.id!==e.pointerId)return;
  active.dy=e.clientY-active.y;
  if(active.axis==="pending")active.axis=dockDrag(e.clientX-active.x,active.dy);
  if(active.axis==="vertical")preview(active.open?Math.max(0,Math.min(1,1-active.dy/160)):Math.max(0,Math.min(1,-active.dy/160)));
 });
 button.addEventListener("pointerup",e=>finish(e,false));
 button.addEventListener("pointercancel",e=>finish(e,true));
 button.addEventListener("lostpointercapture",e=>finish(e,true));
 button.addEventListener("click",e=>{if(swallow&&e.detail!==0){swallow=false;return;}swallow=false;if(canStart())toggle();});
 return ()=>{if(active)finish({pointerId:active.id},true);};
}

// Single coalesced viewport writer. Reserve only the stable base, never the
// temporary overlay/shelf/recovery height. Ignore pinch-zoom displacement.
export function dockViewport({layoutHeight,visualHeight,offsetTop=0,scale=1,baseHeight}){
 const positive=(n,f)=>Number.isFinite(n)&&n>0?n:f,layout=positive(layoutHeight,1),base=positive(baseHeight,116);
 const zoom=Number.isFinite(scale)&&Math.abs(scale-1)>.02;
 const height=Math.round(Math.min(layout,zoom?layout:positive(visualHeight,layout)));
 const bottom=zoom?0:Math.max(0,Math.round(layout-height-(Number.isFinite(offsetTop)?offsetTop:0)));
 return Object.freeze({height,bottom,reserve:Math.ceil(base)+12});
}
export function createDockGeometry({win,root,base,active}){
 let frame=null,last=null;
 function write(node,name,value){const v=value+"px";if(node.style.getPropertyValue(name)!==v)node.style.setProperty(name,v);}
 function flush(){frame=null;if(!active()||!base.isConnected)return;const v=win.visualViewport;
  const next=dockViewport({layoutHeight:win.innerHeight,visualHeight:v?.height,offsetTop:v?.offsetTop,scale:v?.scale,baseHeight:base.getBoundingClientRect().height});
  if(last&&Object.keys(next).every(k=>next[k]===last[k]))return;last=next;
  write(root.ownerDocument.documentElement,"--dock-available",next.height);write(root.ownerDocument.documentElement,"--dock-keyboard",next.bottom);write(root,"--dock-base",next.reserve-12);write(root.ownerDocument.documentElement,"--dock-reserve",next.reserve);
 }
 return Object.freeze({schedule(){if(frame===null)frame=win.requestAnimationFrame(flush);},cancel(){if(frame!==null)win.cancelAnimationFrame(frame);frame=null;last=null;}});
}
