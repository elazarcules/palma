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
