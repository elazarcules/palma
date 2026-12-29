import {scheduleClock} from "./schedule-split.mjs";
// Native range control provides touch, mouse, keyboard and assistive technology input.
// Default remains synthetic; connected callers must supply an explicit asynchronous apply adapter.
export function mountScheduleSplit(host,{model,labels=["הכנת טיוטת הסכם","פגישת לקוח"],allowed=()=>true,onApply=null,clock=scheduleClock,detailClock=clock,axisNote=null}){
 const doc=host.ownerDocument,win=doc.defaultView;
 const el=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const root=el("section",undefined,"palma-schedule-split"),header=el("div",undefined,"palma-split-heading"),status=el("p",undefined,"palma-split-status");
 const valid=()=>!disposed&&root.isConnected&&allowed()&&!doc.hidden;
 let disposed=false,gestureStart=null,pointer=null,busy=false;
 header.append(el("h3","התאמת שני אירועים סמוכים"),el("p",axisNote??(onApply?"יומן בדיקה, ציר זמן UTC משמאל לימין.":"יומן דמה. ציר הזמן משמאל לימין."),"muted"));
 const stage=el("div",undefined,"palma-split-stage");stage.dir="ltr";
 const ruler=el("div",undefined,"palma-split-ruler"),track=el("div",undefined,"palma-split-track"),first=el("div",undefined,"palma-split-event palma-split-first"),second=el("div",undefined,"palma-split-event palma-split-second");
 const durationA=el("strong"),durationB=el("strong"),titleA=el("span",labels[0],"palma-split-name"),titleB=el("span",labels[1],"palma-split-name");
 for(const [card,title,duration] of [[first,titleA,durationA],[second,titleB,durationB]]){title.dir="auto";card.append(title,duration);}
 track.append(first,second);
 const marker=el("span",undefined,"palma-split-marker");marker.setAttribute("aria-hidden","true");
 const input=el("input");input.type="range";input.className="palma-split-range";input.dataset.actionKind="resize-boundary";input.setAttribute("aria-label","מועד מעבר בין שני האירועים");
 const initial=model.snapshot(),total=initial.end-initial.start;
 input.min=String(initial.start+initial.minimum);input.max=String(initial.end-initial.minimum);input.step=String(initial.step);
 // Native thumb center travels between the same min/max bounds as the event divider.
 stage.style.setProperty("--split-limit",String(initial.minimum/total*100)+"%");
 for(let i=0;i<=4;i++){const tick=el("span",clock(Math.round(initial.start+total*i/4)));ruler.append(tick);}
 stage.append(ruler,track,marker,input);
 const details=el("div",undefined,"palma-split-details"),detailA=el("p"),detailB=el("p");details.append(detailA,detailB);
 const actions=el("div",undefined,"palma-split-actions"),delta=el("p",undefined,"palma-split-delta");
 const btn=(label,cls,fn)=>{const b=el("button",label,cls);b.type="button";b.addEventListener("click",()=>{if(valid()&&!busy)fn()});return b;};
 const minus=btn("−5 דקות","quiet",()=>{model.propose(model.snapshot().boundary-model.snapshot().step);paint();}),plus=btn("+5 דקות","quiet",()=>{model.propose(model.snapshot().boundary+model.snapshot().step);paint();});
 minus.setAttribute("aria-label","הקדמת הגבול בחמש דקות");plus.setAttribute("aria-label","דחיית הגבול בחמש דקות");
 const cancel=btn("ביטול","quiet",()=>{model.cancel();paint();status.textContent="השינויים בוטלו.";});
 const apply=btn(onApply?"בדיקת השינוי":"החלת שינוי","primary",async()=>{
  if(!onApply){model.apply();paint();status.textContent="חלוקת הזמן עודכנה בדמו בלבד.";return;}
  busy=true;gestureStart=null;pointer=null;paint();status.textContent="";
  try{if(await onApply(model.snapshot())===true&&valid()){model.apply();status.textContent="פעולת השמירה אומתה. יש לטעון את היומן מחדש.";}}
  catch{if(valid())status.textContent="לא ניתן לאמת את הפעולה.";}
  finally{busy=false;if(!disposed)paint();}
 });
 const adjustments=el("div",undefined,"palma-split-adjustments");adjustments.append(minus,plus);
 const confirmation=el("div",undefined,"palma-split-confirmation");confirmation.append(cancel,apply);
 actions.append(adjustments,delta,confirmation);status.setAttribute("role","status");
 root.append(header,stage,details,actions,status);host.append(root);
 function paint(){
  const s=model.snapshot();const pct=(s.boundary-s.start)/total*100;
  stage.style.setProperty("--split-position",pct+"%");input.value=String(s.boundary);
  marker.textContent=clock(s.boundary);
  durationA.textContent=s.first+" דק׳";durationB.textContent=s.second+" דק׳";
  detailA.textContent=labels[0]+": "+detailClock(s.start)+" - "+detailClock(s.boundary)+" · "+s.first+" דקות";
  detailB.textContent=labels[1]+": "+detailClock(s.boundary)+" - "+detailClock(s.end)+" · "+s.second+" דקות";
  input.setAttribute("aria-valuetext",detailClock(s.boundary)+", "+labels[0]+" "+s.first+" דקות, "+labels[1]+" "+s.second+" דקות");
  delta.textContent=s.changed?Math.abs(s.delta)+" דקות הועברו ל"+(s.delta>0?labels[0]:labels[1]):"";
  input.disabled=busy;apply.disabled=cancel.disabled=busy||!s.changed;
  minus.disabled=busy||s.boundary<=s.start+s.minimum;plus.disabled=busy||s.boundary>=s.end-s.minimum;
 }
 function abandonGesture(){if(gestureStart!==null){model.propose(gestureStart);gestureStart=null;pointer=null;paint();}}
 input.addEventListener("pointerdown",e=>{if(valid()&&!busy&&e.isPrimary){gestureStart=model.snapshot().boundary;pointer=e.pointerId;}});
 input.addEventListener("pointerup",e=>{if(pointer===e.pointerId){gestureStart=null;pointer=null;}});
 input.addEventListener("pointercancel",e=>{if(pointer===e.pointerId)abandonGesture();});
 input.addEventListener("input",()=>{if(busy){paint();return;}if(!valid()){model.cancel();paint();return;}model.propose(Number(input.value));status.textContent="";paint();});
 input.addEventListener("keydown",e=>{if(e.key==="Escape"&&!busy){e.preventDefault();e.stopPropagation();model.cancel();paint();status.textContent="השינויים בוטלו.";}});
 function hide(){if(doc.hidden&&!busy){model.cancel();gestureStart=null;pointer=null;paint();status.textContent="";}}
 doc.addEventListener("visibilitychange",hide);win.addEventListener("blur",abandonGesture);
 paint();
 return ()=>{disposed=true;doc.removeEventListener("visibilitychange",hide);win.removeEventListener("blur",abandonGesture);model.cancel();root.remove();};
}
