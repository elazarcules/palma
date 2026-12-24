import {animateVisual,cancelMotion} from "./flow.mjs";
import {applyBehaviorProfile,surfaceDuration} from "./surface-behavior.mjs";
import {semanticLabel,TIME_ROLES} from "./semantic.mjs";
import {PURPOSES,civilDate,minuteOfDay,clockLabel,evaluateDraft,monthDays,shiftMonth,DEMO_CONTEXT} from "./time-context.mjs";
const labels={appointment:"פגישה",work_target:"יעד עבודה פנימי",binding_deadline:"מועד משפטי מהמקור",factual_event:"אירוע עובדתי",authority_event:"מועד רשות"};
const messages={invalid_date:"יש להזין תאריך תקין.",invalid_time:"יש להזין שעה ומשך תקינים בתוך יום אחד, כולל מרווחים.",holiday:"ערב חג לדוגמה — נתון בדוי, לא לוח חגים אמיתי.",closure:"סגירת משרד לפי מדיניות הדמו.",after_deadline:"יעד העבודה מאוחר מהמועד המשפטי המקושר לדוגמה.",conflict:"קיימת התנגשות ביומן, כולל מרווחי הכנה.",outside_hours:"המועד חורג משעות הפעילות לדוגמה.",unknown:"הזמינות לא אומתה — אין כיסוי מלא של היומן."};
export function createTimePicker(doc,{context=DEMO_CONTEXT,initialDate="2027-01-13"}={}){
 const validInitial=civilDate(initialDate);const viewDate=validInitial?initialDate:"2027-01-01";
 context=context&&typeof context==="object"?context:{complete:false,days:{}};
 const el=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const button=(text,fn)=>{const b=el("button",text);b.type="button";b.addEventListener("click",fn);return b;};
 const root=el("section",undefined,"palma-time-picker");root.setAttribute("aria-label","בורר זמן הקשרי");applyBehaviorProfile(root,"calendar");
 const intro=el("p","הדגמה בלבד: כל האירועים, החגים והזמינות כאן בדויים. לא נוצר אירוע ולא נרשם מועד משפטי.","muted");
 const controls=el("div",undefined,"time-fields");
 function field(parent,label,input){const l=el("label",label);l.append(input);parent.append(l);return input;}
 const select=el("select");for(const p of PURPOSES){const option=el("option",labels[p]);option.value=p;select.append(option);}field(controls,"סוג המועד",select);
 const date=el("input");date.type="date";date.min="0001-01-01";date.max="9999-12-31";date.value=validInitial?initialDate:"";date.required=true;field(controls,"תאריך מדויק",date);
 const calendar=el("div",undefined,"time-calendar"),head=el("div",undefined,"time-month-head"),caption=el("strong"),grid=el("div",undefined,"time-month-grid");
 let view=viewDate,renderedMonth=null,days=new Map();
 const prev=button("‹",()=>move(-1)),next=button("›",()=>move(1));prev.className=next.className="quiet";prev.setAttribute("aria-label","חודש קודם");next.setAttribute("aria-label","חודש הבא");head.append(prev,caption,next);calendar.append(head,grid);
 const timeFields=el("div",undefined,"time-fields");
 const time=el("input");time.type="time";time.value="10:00";time.step="60";field(timeFields,"שעת התחלה",time);
 const duration=el("select");for(const n of [15,30,45,60,90,120]){const o=el("option",n+" דקות");o.value=String(n);duration.append(o);}duration.value="45";field(timeFields,"משך",duration);
 const buffer=el("select");for(const n of [0,10,15,30]){const o=el("option",n+" דקות");o.value=String(n);buffer.append(o);}field(timeFields,"מרווח לפני ואחרי",buffer);
 const reserveLabel=el("label","שמירת זמן ביומן (הדגמה)");const reserve=el("input");reserve.type="checkbox";reserveLabel.append(reserve);
 const deadline=el("p","מועד משפטי מקושר לדוגמה: 2027-01-14","muted");
 const agenda=el("div",undefined,"time-agenda"),coverage=el("p",undefined,"muted"),status=el("div",undefined,"time-issues");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
 const alternatives=el("div",undefined,"time-alternatives"),preview=button("הצגת טיוטה בלבד",()=>{if(!last?.canPreview)return;receipt.textContent="טיוטה בלבד: "+labels[select.value]+" · "+date.value+(booking()?" · "+time.value+" · "+duration.value+" דקות":"")+". לא נשמר מידע ולא נשלחה הזמנה.";});
 preview.className="primary";const receipt=el("p",undefined,"muted");receipt.setAttribute("role","status");
 const legend=el("p","● עומס  ·  ◇ חג  ·  × סגור  ·  ? לא אומת","muted");
 const purposeMarker=el("div",undefined,"time-purpose-marker");root.append(intro,controls,purposeMarker,calendar,legend,reserveLabel,deadline,timeFields,agenda,coverage,status,alternatives,preview,receipt);
 let last=null;
 const booking=()=>select.value==="appointment"||select.value==="work_target"&&reserve.checked;
 function marker(d){const info=context.days?.[d];return info?.closure?"×":info?.holiday?"◇":!info?.complete||!context.complete?"?":info.busy?.length?"●":"";}
 function move(delta){const n=shiftMonth(view,delta);if(n){cancelMotion(grid);view=n;drawMonth();const sign=doc.documentElement.dir==="rtl"?-1:1;animateVisual(grid,[{transform:"translateX("+(delta*sign*8)+"px)",opacity:.94},{transform:"none",opacity:1}],{duration:surfaceDuration(root,180),easing:"cubic-bezier(.2,.8,.2,1)"});}}
 function drawMonth(){
  const key=view.slice(0,7);if(renderedMonth!==key){
   cancelMotion(grid);renderedMonth=key;days=new Map();grid.replaceChildren();const x=civilDate(view);
   caption.textContent=new Intl.DateTimeFormat("he-IL",{month:"long",year:"numeric",timeZone:"UTC"}).format(x);
   for(const name of ["א׳","ב׳","ג׳","ד׳","ה׳","ו׳","ש׳"])grid.append(el("span",name,"time-weekday"));
   for(const d of monthDays(view)){
    if(!d){grid.append(el("span"));continue;}
    const b=button(String(Number(d.slice(-2))),()=>{date.value=d;refresh();});b.dataset.date=d;b.setAttribute("aria-label",d+(marker(d)?" · "+({"×":"סגור","◇":"חג לדוגמה","?":"לא אומת","●":"עומס"}[marker(d)]):" · ללא אירועים בדמו"));const mark=el("small",marker(d));mark.setAttribute("aria-hidden","true");b.append(mark);days.set(d,b);grid.append(b);
   }
  }
  for(const [d,b] of days)b.setAttribute("aria-pressed",String(d===date.value));
  prev.disabled=!shiftMonth(view,-1);next.disabled=!shiftMonth(view,1);
 }
 function refresh(){
  receipt.textContent="";if(civilDate(date.value)&&date.value.slice(0,7)!==view.slice(0,7))view=date.value;drawMonth();
  const work=select.value==="work_target",isBooking=booking();reserveLabel.hidden=!work;deadline.hidden=!work;timeFields.hidden=!isBooking;agenda.hidden=!isBooking;
  purposeMarker.replaceChildren(semanticLabel(doc,TIME_ROLES[select.value],labels[select.value]));
  const draft={purpose:select.value,date:date.value,time:time.value,duration:Number(duration.value),reserve:reserve.checked,bufferBefore:Number(buffer.value),bufferAfter:Number(buffer.value),linkedDeadline:"2027-01-14"};
  last=evaluateDraft(draft,context);preview.disabled=!last.canPreview;
  const info=context.days?.[date.value];
  agenda.replaceChildren();
  if(isBooking&&info){
   const heading=el("strong","זמינות יומית לדוגמה · "+(context.zone??"אזור זמן לא אומת"));
   agenda.append(heading);
   if(Number.isInteger(info.hours?.start)&&Number.isInteger(info.hours?.end)&&info.hours.start>=0&&info.hours.end<=1440&&info.hours.start<info.hours.end)agenda.append(el("p","שעות פעילות: "+clockLabel(info.hours.start)+"–"+clockLabel(info.hours.end),"muted"));
   for(const b of (Array.isArray(info.busy)?info.busy:[]).filter(x=>Number.isInteger(x?.start)&&Number.isInteger(x?.end)&&x.start>=0&&x.end<=1440&&x.start<x.end))agenda.append(el("p","תפוס · "+clockLabel(b.start)+"–"+clockLabel(b.end),"time-busy"));
   if(last.window)agenda.append(el("p","החלון שנבדק כולל מרווחים: "+clockLabel(last.window.start)+"–"+clockLabel(last.window.end),"time-window"));
  }
  coverage.textContent=isBooking?(last.occupancyChecked?"נבדק היומן הסינתטי בלבד; לא בוצעה בדיקה מול Palma Calendar או יומן אמיתי.":"כיסוי הזמינות אינו מלא."):select.value==="binding_deadline"?"תאריך המקור נשמר בטיוטה ללא הזזה או עיגול. אין חישוב משפטי.":"לא נבדקת תפוסת יומן עבור סוג מועד זה.";
  status.replaceChildren();for(const issue of last.issues){const p=semanticLabel(doc,issue.severity==="block"?"danger":issue.severity==="advisory"?"warning":"neutral",messages[issue.code],{tag:"p"});p.classList.add("time-issue");p.dataset.severity=issue.severity;status.append(p);}
  if(!last.issues.length)status.append(el("p",isBooking?"לא נמצאו התנגשויות בנתוני הדמו.":"לא נמצאה אזהרה בנתוני הדמו."));
  alternatives.replaceChildren();if(last.alternatives.length){alternatives.append(el("p","חלופות לפי נתוני הדמו:","muted"));for(const t of last.alternatives)alternatives.append(button(t,()=>{time.value=t;refresh();time.focus();}));}
 }
 for(const input of [select,date,time,duration,buffer,reserve])input.addEventListener("change",refresh);
 refresh();return root;
}
