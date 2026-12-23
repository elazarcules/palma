import {semanticLabel} from "./semantic.mjs";
import {worktimeLabel} from "./worktime.mjs";
// Both surfaces mount the same in-memory model. All controls are synthetic.
export function mountWorktime(host,{model,scope,matters=[],allowed=()=>true,initial="today",preferred=null,exit=null}){
 const doc=host.ownerDocument;
 const el=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const root=el("section",undefined,"pt-shell"),status=el("p");status.setAttribute("role","status");
 host.append(root);let tab=initial,disposed=false,interval=null,updates=[],message="",target=preferred??"",shown=false;
 const valid=()=>!disposed&&allowed()&&root.isConnected&&!doc.hidden;
 function action(fn,msg){if(!valid())return;try{fn();message=msg;draw(true);}catch{message="לא ניתן לבצע את הפעולה. בדוק את מצב השעון.";draw(true);}}
 const button=(label,fn,cls="quiet")=>{const b=el("button",label,cls);b.type="button";b.addEventListener("click",()=>{if(valid())fn();});return b;};
 function targetLabel(id){return matters.find(m=>m.id===id)?.title??"עבודה ללא שיוך";}
 function select(value,change){const s=el("select");s.setAttribute("aria-label","שיוך לתיק");const empty=el("option","ללא שיוך לתיק");empty.value="";s.append(empty);for(const m of matters){const o=el("option",m.title);o.value=m.id;s.append(o);}s.value=matters.some(m=>m.id===value)?value:"";s.addEventListener("change",()=>change?.(s.value));return s;}
 function timer(p,snapshot,key){const clock=el("b",worktimeLabel(snapshot?.ms??0),"pt-clock");clock.dir="ltr";p.append(clock);updates.push({clock,key});}
 function panel(title){const p=el("section",undefined,"pt-card");p.append(el("h3",title));root.append(p);return p;}
 function draw(refocus=false){
  if(!valid()){root.replaceChildren();shown=false;return;}
  const focused=refocus&&root.contains(doc.activeElement)?doc.activeElement.textContent:null;
  root.replaceChildren();updates=[];shown=true;let s;try{s=model.snapshot(scope);}catch{root.append(el("p","השעון אינו זמין. אין אישור למדידה."));return;}
  const header=el("header",undefined,"pt-head");header.append(el("h2","Palma Time"),el("p","הדגמה בלבד · הנתונים מתאפסים בטעינה מחדש","muted"));if(exit)header.append(button("חזרה לפאלמה",exit));root.append(header);
  const nav=el("nav",undefined,"pt-tabs");nav.setAttribute("aria-label","ניווט Palma Time");
  for(const [id,label] of [["today","היום"],["review","סקירה"],["reports","דוחות"]]){const b=button(label,()=>{tab=id;message="";draw(true);});if(id===tab)b.setAttribute("aria-current","page");nav.append(b);}root.append(nav);
  if(tab==="today"){
   const day=panel("יום עבודה");timer(day,s.attendance,"attendance");
   day.append(el("p",s.attendance?s.attendance.state==="running"?"יום פתוח":"בהפסקה":"יום עבודה סגור"));
   if(!s.attendance)day.append(button("התחל יום",()=>action(()=>model.startDay(scope),"יום העבודה נפתח בדמו."),"primary"));
   else{day.append(button(s.attendance.state==="running"?"הפסקה":"חזרה מהפסקה",()=>action(()=>s.attendance.state==="running"?model.pauseDay(scope):model.resumeDay(scope),"מצב יום העבודה עודכן.")));
    day.append(button("סיים יום",()=>action(()=>model.finishDay(scope),"יום העבודה נסגר. שעון הפעילות לא שונה.")));}
   day.append(el("p","זמן הפסקה אינו נספר בדמו. אין סיווג שכר או חישוב נוכחות משפטי.","muted"));
   const p=panel("שעון פעילות");timer(p,s.activity,"activity");
   if(s.otherActivity)p.append(el("p","יש שעון פעילות פתוח במרחב אחר. יש לעצור אותו שם לפני התחלת פעילות חדשה."));
   else if(s.activity){p.append(el("p",s.activity.label),button(s.activity.state==="running"?"השהה פעילות":"המשך פעילות",()=>action(()=>s.activity.state==="running"?model.pauseActivity(scope):model.resumeActivity(scope),"מצב הפעילות עודכן.")),button("עצור פעילות",()=>action(()=>model.stopActivity(scope),"המדידה הסתיימה; זמן חיובי נשמר כטיוטה לסקירה.")));}
   else{const pick=select(target,v=>target=v);p.append(pick,button("התחל פעילות",()=>action(()=>model.startActivity(scope,pick.value||null,targetLabel(pick.value)),"שעון הפעילות הופעל בדמו."),"primary"));}
   const manual=panel("דיווח ידני");const pick=select(target),minutes=el("input");minutes.type="number";minutes.min="1";minutes.max="1440";minutes.step="1";minutes.placeholder="25";minutes.setAttribute("aria-label","משך פעילות בדקות");manual.append(pick,minutes,button("שמור טיוטה",()=>action(()=>model.manual(scope,Number(minutes.value),pick.value||null,targetLabel(pick.value)),"נשמרה טיוטת פעילות.")));
  }else if(tab==="review"){
   const p=panel("סקירת פעילות");p.append(el("p","רישום ידני או מדידה אינם חיוב. רשומות ללא שיוך דורשות סקירה.","muted"));
   if(!s.entries.length)p.append(el("p","אין פעילויות מתועדות."));
   for(const e of [...s.entries].reverse()){
    const row=el("section",undefined,"pt-entry");row.append(el("strong",e.label),el("p",e.date+" · "+worktimeLabel(e.ms)+" · "+(e.source==="manual"?"ידני":"שעון")),semanticLabel(doc,e.status==="reviewed"?"success":"review",e.status==="reviewed"?"נסקר":"טיוטה",{pill:true}));
    if(e.status==="draft"){const pick=select(e.matter??"");const minutes=el("input");minutes.type="number";minutes.min="1";minutes.max="1440";minutes.step="1";minutes.placeholder="ללא שינוי";minutes.setAttribute("aria-label","תיקון משך בדקות (אופציונלי)");row.append(pick,minutes,button("אשר סקירה",()=>action(()=>model.review(scope,e.id,{matter:pick.value||null,label:targetLabel(pick.value),...(minutes.value?{minutes:Number(minutes.value)}:{})}),"הפעילות נסקרה בדמו; לא נוצר חיוב.")));}
    p.append(row);
   }
  }else{
   const p=panel("דוחות בסשן הנוכחי");const sum=a=>a.reduce((n,e)=>n+e.ms,0);
   for(const [label,value] of [["ימי עבודה סגורים",worktimeLabel(sum(s.days))],["פעילות מתועדת",worktimeLabel(sum(s.entries))],["פעילות שנסקרה",worktimeLabel(sum(s.entries.filter(e=>e.status==="reviewed")))],["טיוטות לסקירה",String(s.entries.filter(e=>e.status==="draft").length)]]){const r=el("div",undefined,"pt-stat");r.append(el("span",label),el("strong",value));p.append(r);}
   p.append(el("p","הדוח מסכם רשומות בסשן, לא שעות חיוב. חפיפה אפשרית בדיווח ידני; לא הוסקה תפוסה או עבודה בפועל.","muted"));
  }
  status.textContent=message;root.append(status);
  if(focused){const b=[...root.querySelectorAll("button")].find(x=>x.textContent===focused);(b??nav.querySelector('[aria-current="page"]'))?.focus({preventScroll:true});}
 }
 function tick(){if(!valid()){if(shown){root.replaceChildren();shown=false;}return;}if(!shown){draw();return;}try{const s=model.snapshot(scope);for(const {clock,key} of updates)clock.textContent=worktimeLabel(s[key]?.ms??0);}catch{root.replaceChildren(el("p","השעון אינו זמין. אין אישור למדידה."));updates=[];}}
 const visibility=()=>{if(doc.hidden){root.replaceChildren();shown=false;}else draw();};
 doc.addEventListener("visibilitychange",visibility);draw();interval=setInterval(tick,1000);
 return ()=>{disposed=true;clearInterval(interval);doc.removeEventListener("visibilitychange",visibility);root.remove();};
}

/** MOT-11: compact Today entry. No new clock: project the same scoped synthetic model. */
export function mountTimeDial(host,{model,scope,allowed=()=>true,open,feedback=()=>{}}){
 const doc=host.ownerDocument,ns="http://www.w3.org/2000/svg";
 const el=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const root=el("section",undefined,"palma-time-dial palma-time-dial-compact");root.setAttribute("aria-label","שעון עבודה מהיר");host.append(root);
 const entry=el("button",undefined,"palma-time-dial-entry quiet");entry.type="button";entry.setAttribute("aria-label","Palma Time · שעון עבודה");entry.addEventListener("click",()=>{if(valid())open();});
 const dial=doc.createElementNS(ns,"svg");dial.setAttribute("viewBox","0 0 100 100");dial.setAttribute("aria-hidden","true");dial.setAttribute("class","palma-time-dial-face");
 const ticks=[];for(let i=0;i<60;i++){const t=doc.createElementNS(ns,"line");t.setAttribute("x1","50");t.setAttribute("x2","50");t.setAttribute("y1","5");t.setAttribute("y2",i%5===0?"14":"10");t.setAttribute("transform","rotate("+i*6+" 50 50)");t.setAttribute("class",i%5===0?"major":"");dial.append(t);ticks.push(t);}
 const hands=doc.createElementNS(ns,"path");hands.setAttribute("d","M50 32V50L63 57");hands.setAttribute("class","dial-hands");dial.append(hands);
 const body=el("span",undefined,"palma-time-dial-readout"),label=el("span","שעון פעילות","palma-time-dial-label"),clock=el("strong","00:00:00","palma-time-dial-clock"),state=el("span","מוכן למדידה","palma-time-dial-state");clock.dir="ltr";body.append(label,clock,state);const bevel=el("span",undefined,"palma-time-dial-bezel palma-optical-recess");bevel.append(dial);entry.append(bevel,body);
 const controls=el("div",undefined,"palma-time-dial-actions");
 const control=(fn,cls="quiet")=>{const b=el("button",undefined,cls);b.type="button";b.addEventListener("click",fn);return b;};
 const main=control(()=>act("activity"),"primary palma-optical-accent"),stop=control(()=>act("finish"));controls.append(main,stop);
 const actionIcon=(b,path,caption,accessible)=>{const svg=doc.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");const p=doc.createElementNS(ns,"path");p.setAttribute("d",path);svg.append(p);b.replaceChildren(svg,el("span",caption));b.setAttribute("aria-label",accessible);b.title=accessible;};
 actionIcon(stop,"M7 7h10v10H7z","סיום","סיים מדידה");
 const attendance=el("div",undefined,"palma-time-dial-attendance"),dayText=el("span","יום עבודה סגור","muted"),day=control(()=>act("day"));attendance.append(dayText,day);
 const notice=el("p","","palma-time-dial-notice sr");notice.setAttribute("role","status");
 const row=el("div",undefined,"palma-time-dial-main");row.append(entry,controls);root.append(row,attendance,notice);
 let disposed=false,rendered=null;
 function valid(){return !disposed&&root.isConnected&&allowed()&&!doc.hidden;}
 function clear(){root.hidden=true;clock.textContent="";dayText.textContent="";state.textContent="";notice.textContent="";rendered=null;}
 function refresh(){
  if(!valid()){clear();return;}
  let s;try{s=model.snapshot(scope);}catch{root.hidden=false;clock.textContent="—";state.textContent="השעון אינו זמין";main.disabled=stop.disabled=day.disabled=true;dayText.textContent="";rendered=null;return;}
  root.hidden=false;const a=s.activity,d=s.attendance,k=s.otherActivity?"blocked":a?.state??"idle";
  const seconds=Math.floor((a?.ms??0)/1000)%60;
  clock.textContent=worktimeLabel(a?.ms??0);
  if(rendered!==k){root.dataset.state=k;state.textContent={running:"מדידה פעילה",paused:"בהשהיה",idle:"מוכן למדידה",blocked:"פעילות פתוחה במרחב אחר"}[k];const action={running:["M9 5v14m6-14v14","השהיה","השהה פעילות"],paused:["M9 5l11 7-11 7z","המשך","המשך פעילות"],idle:["M9 5l11 7-11 7z","התחלה","התחל מדידה"],blocked:["M9 5l11 7-11 7z","התחלה","התחל מדידה"]}[k];actionIcon(main,...action);rendered=k;}
  main.disabled=k==="blocked";stop.disabled=!a;stop.hidden=!a;
  for(let i=0;i<ticks.length;i++)ticks[i].classList.toggle("elapsed",!!a&&i<seconds);
  dayText.textContent=d?(d.state==="running"?"יום עבודה פתוח · ":"יום עבודה בהפסקה · ")+worktimeLabel(d.ms):"יום עבודה סגור";
  day.disabled=false;day.textContent=d?"ניהול יום":"התחל יום";
 }
 function act(which){
  if(!valid())return;
  try{
   const s=model.snapshot(scope);
   if(which==="day"){if(s.attendance){open();return;}model.startDay(scope);notice.textContent="יום העבודה נפתח בדמו.";}
   else if(which==="finish"){if(!s.activity)return;const draft=model.stopActivity(scope);notice.textContent=draft?"המדידה הסתיימה. נוצרה טיוטה לסקירה.":"המדידה הסתיימה ללא זמן חיובי.";}
   else{if(s.otherActivity)return;if(!s.activity){model.startActivity(scope);notice.textContent="המדידה החלה ללא שיוך לתיק.";}else if(s.activity.state==="running"){model.pauseActivity(scope);notice.textContent="המדידה בהשהיה.";}else{model.resumeActivity(scope);notice.textContent="המדידה חודשה.";}}
   notice.classList.add("sr");feedback();
  }catch{notice.textContent="לא ניתן לבצע את הפעולה.";notice.classList.remove("sr");}
  refresh();if(which==="finish"&&doc.activeElement===stop)main.focus({preventScroll:true});
 }
 doc.addEventListener("visibilitychange",refresh);refresh();
 const interval=setInterval(refresh,1000);
 return ()=>{disposed=true;clearInterval(interval);doc.removeEventListener("visibilitychange",refresh);root.remove();};
}
