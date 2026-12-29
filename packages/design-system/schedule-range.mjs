// Shared native range gesture lifecycle. Cancellation restores the pre-gesture
// proposal; Escape/visibility restore the committed model. Never commits a write.
export function bindScheduleRange(input,{valid,busy,read,propose,cancel,paint,onChange=()=>{},onCancel=()=>{}}){
 const doc=input.ownerDocument,win=doc.defaultView;
 let pointer=null,initial=null;
 const clear=()=>{pointer=null;initial=null;};
 const abandon=()=>{if(initial!==null&&!busy()){if(valid())propose(initial);else cancel();clear();paint();}};
 const down=e=>{if(valid()&&!busy()&&e.isPrimary&&pointer===null){pointer=e.pointerId;initial=read();}};
 const up=e=>{if(pointer===e.pointerId)clear();};
 const pointerCancel=e=>{if(pointer===e.pointerId)abandon();};
 const change=()=>{if(busy()){paint();return;}if(!valid()){cancel();clear();paint();return;}propose(Number(input.value));onChange();paint();};
 const key=e=>{if(e.key==="Escape"&&!busy()){e.preventDefault();e.stopPropagation();clear();cancel();paint();onCancel();}};
 const hide=()=>{if(doc.hidden&&!busy()){clear();cancel();paint();onChange();}};
 const handlers=[["pointerdown",down],["pointerup",up],["pointercancel",pointerCancel],["input",change],["keydown",key]];
 for(const [type,fn] of handlers)input.addEventListener(type,fn);
 // Release outside the range can occur without pointer capture.
 win.addEventListener("pointerup",up);win.addEventListener("pointercancel",pointerCancel);win.addEventListener("blur",abandon);doc.addEventListener("visibilitychange",hide);
 return Object.freeze({clear,dispose(){clear();for(const [type,fn] of handlers)input.removeEventListener(type,fn);win.removeEventListener("pointerup",up);win.removeEventListener("pointercancel",pointerCancel);win.removeEventListener("blur",abandon);doc.removeEventListener("visibilitychange",hide);}});
}
