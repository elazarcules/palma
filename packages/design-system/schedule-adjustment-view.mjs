import {scheduleClock} from "./schedule-split.mjs";
import {bindScheduleRange} from "./schedule-range.mjs";
const labels={move:"הזזת אירוע",resize_start:"שינוי שעת התחלה",resize_end:"שינוי שעת סיום"};
// Reuse the shared calendar surface, tokens and native range gesture lifecycle.
export function mountScheduleAdjustment(host,{model,title="פגישת לקוח",clock=scheduleClock,detailClock=clock,allowed=()=>true,onApply=null,axisNote=null}){
 const doc=host.ownerDocument;
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 let busy=false,disposed=false;
 const root=el("section",undefined,"palma-schedule-adjustment palma-schedule-split"),status=el("p",undefined,"palma-split-status");
 const valid=()=>!disposed&&root.isConnected&&!doc.hidden&&allowed();
 const btn=(label,fn,cls="quiet")=>{const b=el("button",label,cls);b.type="button";b.addEventListener("click",()=>{if(valid()&&!busy)fn();});return b;};
 const header=el("div",undefined,"palma-split-heading");header.append(el("h3","התאמת אירוע"),el("p",axisNote??(onApply?"ציר הזמן לפי דקות בפועל.":"יומן דמה. ציר הזמן משמאל לימין."),"muted"));
 const modeGroup=el("fieldset",undefined,"palma-adjust-modes");modeGroup.append(el("legend","סוג התאמה"));
 const modes=Object.entries(labels).map(([key,label])=>{
  const button=btn(label,()=>{gesture.clear();model.setMode(key);status.textContent="";paint();});modeGroup.append(button);return [key,button];
 });
 const stage=el("div",undefined,"palma-adjust-stage");stage.dir="ltr";
 const ruler=el("div",undefined,"palma-split-ruler palma-adjust-ruler"),track=el("div",undefined,"palma-adjust-track");
 const original=el("div",undefined,"palma-adjust-original"),proposal=el("div",undefined,"palma-adjust-proposal");
 original.setAttribute("aria-hidden","true");proposal.setAttribute("aria-hidden","true");
 const eventName=el("span",title,"palma-split-name"),duration=el("strong");eventName.dir="auto";proposal.append(eventName,duration);track.append(original,proposal);
 stage.append(ruler,track);
 const before=el("p"),after=el("p"),details=el("div",undefined,"palma-split-details");
 details.append(before,after);
 const rangeLabel=el("label",undefined,"palma-adjust-range-label"),rangeText=el("span"),range=el("input");range.type="range";range.dir="ltr";range.className="palma-adjust-range";rangeLabel.append(rangeText,range);
 const actions=el("div",undefined,"palma-split-actions"),adjust=el("div",undefined,"palma-split-adjustments"),confirmation=el("div",undefined,"palma-split-confirmation");
 const shift=n=>{model.propose(model.snapshot().value+n);status.textContent="";paint();};
 const minus=btn("-5 דקות",()=>shift(-5)),plus=btn("+5 דקות",()=>shift(5));
 minus.setAttribute("aria-label","הקדמה בחמש דקות");plus.setAttribute("aria-label","דחייה בחמש דקות");adjust.append(minus,plus);
 const reset=btn("ביטול",()=>{gesture.clear();model.cancel();paint();status.textContent="השינויים בוטלו.";});
 const apply=btn(onApply?"בדיקת השינוי":"החלת שינוי בדמו",async()=>{
  gesture.clear();
  if(!onApply){model.apply();paint();status.textContent="האירוע עודכן בדמו בלבד.";return;}
  busy=true;paint();status.textContent="";
  try{if(await onApply(model.snapshot())===true&&valid()){model.apply();status.textContent="פעולת השמירה אומתה. יש לטעון את היומן מחדש.";}}
  catch{if(valid())status.textContent="לא ניתן לאמת את הפעולה.";}
  finally{busy=false;if(!disposed)paint();}
 },"primary");
 confirmation.append(reset,apply);actions.append(adjust,confirmation);status.setAttribute("role","status");
 root.append(header,modeGroup,stage,details,rangeLabel,actions,status);host.append(root);
 const initial=model.snapshot(),total=initial.windowEnd-initial.windowStart;
 for(let n=0;n<=4;n++)ruler.append(el("span",clock(Math.round(initial.windowStart+total*n/4))));
 function place(n,a,b){
  n.style.setProperty("--adjust-left",((a-initial.windowStart)/total*100)+"%");
  n.style.setProperty("--adjust-width",((b-a)/total*100)+"%");
 }
 function paint(){
  const s=model.snapshot();root.dataset.mode=s.mode;
  for(const [key,b] of modes){b.setAttribute("aria-pressed",String(key===s.mode));b.disabled=busy;}
  place(original,s.originalStart,s.originalEnd);place(proposal,s.start,s.end);
  duration.textContent=s.duration+" דק׳";
  before.textContent="מקורי: "+detailClock(s.originalStart)+" - "+detailClock(s.originalEnd);
  after.textContent="מוצע: "+detailClock(s.start)+" - "+detailClock(s.end)+" · "+s.duration+" דקות";
  rangeText.textContent=labels[s.mode];range.setAttribute("aria-label",labels[s.mode]);
  range.min=String(s.min);range.max=String(s.max);range.step=String(s.step);range.value=String(s.value);
  range.setAttribute("aria-valuetext",detailClock(s.value)+", "+s.duration+" דקות");
  range.disabled=busy||s.min===s.max;minus.disabled=busy||s.value<=s.min;plus.disabled=busy||s.value>=s.max;reset.disabled=apply.disabled=busy||!s.changed;
 }
 const gesture=bindScheduleRange(range,{valid,busy:()=>busy,read:()=>model.snapshot().value,propose:v=>model.propose(v),cancel:()=>model.cancel(),paint,onChange:()=>{status.textContent="";},onCancel:()=>{status.textContent="השינויים בוטלו.";}});
 paint();
 return ()=>{disposed=true;gesture.dispose();model.cancel();root.remove();};
}
