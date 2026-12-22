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
    const row=el("section",undefined,"pt-entry");row.append(el("strong",e.label),el("p",e.date+" · "+worktimeLabel(e.ms)+" · "+(e.source==="manual"?"ידני":"שעון")+" · "+(e.status==="reviewed"?"נסקר":"טיוטה")));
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
