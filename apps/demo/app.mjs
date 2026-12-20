import {createContext} from "./packages/omnisurface/context.mjs";
import {discover,propose,executeReviewed} from "./packages/omnisurface/engine.mjs";
import {createModel,WORKSPACES} from "./model.mjs";
const $=id=>document.getElementById(id);
const model=createModel(),ctx=createContext({actor:"10000000-0000-0000-0000-000000000003",session:"10000000-0000-0000-0000-000000000004",workspace:WORKSPACES.personal});
let key="personal",page="today",matterId=null,comparisonId=null,dark=matchMedia('(prefers-color-scheme:dark)').matches,busy=false,omniOpen=false,themeOverride=false;
const paths={today:"M3 11 12 3l9 8v10H3z M9 21v-7h6v7",inbox:"M4 5h16l2 10v5H2v-5z M2 15h6l2 3h4l2-3h6",matters:"M3 6h7l2 2h9v12H3z",docs:"M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6m-6 4h6",tasks:"M4 5h16v15H4z M8 12l3 3 5-6",people:"M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21v-2a8 8 0 0 1 16 0v2",tools:"M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",time:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l4 2"};
const navs=[["today","היום"],["inbox","נכנס"],["matters","תיקים"],["docs","מסמכים"],["tasks","משימות"],["people","אנשים"],["time","זמן"],["tools","כלים"]];
const mobile=["today","inbox","matters","people","tools"];
function el(t,text,cls){const e=document.createElement(t);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function btn(text,fn,cls){const e=el("button",text,cls);e.type="button";e.addEventListener("click",fn);return e;}
function icon(name){let s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.setAttribute("viewBox","0 0 24 24");s.setAttribute("aria-hidden","true");let p=document.createElementNS(s.namespaceURI,"path");p.setAttribute("d",paths[name]??paths.tools);s.append(p);return s;}
function say(t){$("status").textContent=t;}
function setOmni(open){omniOpen=Boolean(open)&&safe();$("omni").hidden=!omniOpen;$("omni-toggle").disabled=!safe();$("omni-toggle").setAttribute("aria-expanded",String(omniOpen));}
function openPage(p,m=null,c=null){page=p;matterId=m;comparisonId=c;ctx.invalidate();omniOpen=false;render();$("main").focus();}
function section(root,title,action){let h=el("div",undefined,"section-title");h.append(el("h2",title));if(action)h.append(action);root.append(h);let panel=el("section",undefined,"panel");root.append(panel);return panel;}
function row(parent,title,sub,action,avatar){let r=el("div",undefined,"row-item"),body=el("div",undefined,"row-main");if(avatar)r.append(el("div",avatar,"avatar"));body.append(el("h3",title));if(sub)body.append(el("p",sub,"muted"));r.append(body);if(action)r.append(action);parent.append(r);}
const safe=()=>{let s=ctx.snapshot();return !s.locked&&s.mode==="normal";};
function heading(root,title,subtitle){root.append(el("h1",title));if(subtitle)root.append(el("p",subtitle,"muted"));}
function selectOne(kind,id){let s=ctx.snapshot();if(!ctx.setSelection([{id,kind,workspace:s.workspace}]))return false;return true;}
function choose(id){
 if(!safe()||busy)return;setOmni(true);let s=ctx.snapshot(),r=propose(id,s),out=$("review");out.replaceChildren();
 if(r.type==="blocked"){out.append(el("p","הפעולה אינה זמינה."));return;}
 if(r.type==="select"){
  if(id==="document.compare"||id==="document.extraction"){if(page!=="docs")openPage("docs");setOmni(true);$("review").append(el("p",id==="document.compare"?"בחר שני מסמכים להשוואה.":"בחר גרסת מסמך אחת."));}
  else if(id==="task.complete"){openPage("tasks");setOmni(true);$("review").append(el("p","בחר משימה לסקירה."));}
  else if(id==="matter.open")openPage("matters");
  else out.append(el("p","שיתוף אמיתי אינו זמין בדמו."));
  return;
 }
 if(r.type==="review"){
  if(!ctx.setReview(r))return;
  const data=model.read(key),labels=s.selection.map(x=>[...data.documents,...data.tasks].find(d=>d.id===x.id)?.title??"פריט דמה");
  out.append(el("h3",id==="document.compare"?"סקירת השוואה":"אישור השלמת משימה"));
  labels.forEach((t,i)=>out.append(el("p",(id==="document.compare"?(i===0?"מקור: ":"גרסה חדשה: "):"")+t)));
  const ticket=ctx.ticket(),workspaceKey=key,confirm=btn("אישור וביצוע בדמו",async()=>{
   if(busy||!ctx.accepts(ticket)||!ctx.snapshot().review)return;
   busy=true;confirm.disabled=true;
   try{let result=await executeReviewed({id,context:ctx.snapshot(),review:ctx.snapshot().review,confirmed:true},(n,p)=>model.rpc(workspaceKey,n,p));
    if(!ctx.accepts(ticket))return;
    if(result.status!=="accepted")throw Error("not accepted");
    say("פעולת דמה בוצעה");openPage(id==="document.compare"?"comparison":"tasks",null,id==="document.compare"?result.value:null);
   }catch{if(ctx.accepts(ticket))out.append(el("p","הפעולה לא הושלמה."));}
   finally{busy=false;confirm.disabled=false;}
  },"primary");
  out.append(confirm);confirm.focus();return;
 }
 if(r.type==="step-up-route"){out.append(el("h3","שיתוף מאומת"),el("p","שיתוף חיצוני מצריך אימות מוגבר בצד השרת. לא מתבצע בדמו."));return;}
 const map={"office.today":"today","matter.list":"matters","matter.create":"create","document.list":"docs","document.capture":"inbox","task.list":"tasks","time.open":"time","tools.open":"tools","help.open":"help"};
 if(id==="workspace.switch"){$("workspace").focus();return;}
 if(id==="matter.open"){openPage("matter",s.selection[0]?.id);return;}
 if(id==="document.extraction"){const d=model.read(key).documents.find(x=>x.id===s.selection[0]?.id);if(d){out.append(el("h3","טקסט סינתטי"),...d.clauses.map(c=>el("p",c[2])));}return;}
 if(map[id])openPage(map[id]);
}
function renderSuggestions(){
 const s=ctx.snapshot(),root=$("suggestions");root.replaceChildren();
 if(!safe())return;let hits=discover(s.query,s);
 for(const c of hits){let b=btn(c.label,()=>choose(c.id));b.append(el("small",c.selectionReady?"זמין בהקשר הנוכחי":"פעולה"));root.append(b);}
 if(!hits.length)root.append(el("p","לא נמצאה פעולה. נסה ״השווה״ או ״סרוק״.","muted"));say(hits.length+" פעולות מתאימות");
}
function selectionChanged(id,input){
 let s=ctx.snapshot(),sel=s.selection.filter(x=>x.kind==="version"&&x.id!==id);if(input.checked)sel.push({kind:"version",id,workspace:s.workspace});
 if(!ctx.setSelection(sel)){input.checked=false;say("ניתן לבחור עד שני מסמכים");return;}
 $("review").replaceChildren();renderSuggestions();
 let b=$("compare-selected");if(b)b.disabled=sel.length!==2;
}
function docsList(root,items){
 const p=section(root,"גרסאות מסמכים");
 for(const d of items){let r=el("div",undefined,"row-item"),label=el("label",undefined,"doc-choice"),input=el("input");input.type="checkbox";input.checked=ctx.snapshot().selection.some(x=>x.id===d.id);input.addEventListener("change",()=>selectionChanged(d.id,input));label.append(input,el("span",d.title));r.append(label,el("span","V"+d.version,"pill"));p.append(r);}
 const compare=btn("השווה את הנבחרים",()=>choose("document.compare"),"primary");compare.id="compare-selected";compare.disabled=ctx.snapshot().selection.length!==2;p.append(compare);
}
function taskList(root,items){
 const p=section(root,"משימות");
 for(const t of items)row(p,t.title,t.done?"הושלמה":"ממתינה",t.done?el("span","בוצע","pill"):btn("סקירה והשלמה",()=>{if(selectOne("task",t.id)){renderSuggestions();choose("task.complete");}}));
}
function matterList(root,items){const p=section(root,"תיקים פעילים",btn("תיק חדש",()=>openPage("create"),"quiet"));for(const m of items)row(p,m.title,m.number+" · "+m.type,btn("פתיחה",()=>openPage("matter",m.id)));}
function renderContent(){
 const root=$("content");$("main").dataset.page=page;root.replaceChildren();if(!safe()){heading(root,ctx.snapshot().locked?"סביבת העבודה נעולה":"מצב פרטיות","המידע מוסתר מהתצוגה. זוהי הדמיה בלבד, לא אימות או אבטחה אמיתיים.");return;}
 const data=model.read(key);
 if(page==="today"){
  heading(root,"היום שלך","מקום אחד לפעולות החשובות הבאות.");
  const pending=data.tasks.filter(t=>!t.done),incoming=data.inbox.filter(i=>!i.read);
  if(pending.length){const first=pending[0],p=el("section",undefined,"panel");p.append(el("p","הפעולה הבאה","muted"),el("h2",first.title),btn("סקירה והשלמה",()=>{if(selectOne("task",first.id)){renderSuggestions();choose("task.complete");}},"primary"));root.append(p);}
  else {const p=el("section",undefined,"panel");p.append(el("h2","אין משימות פתוחות"),btn("לכל המשימות",()=>openPage("tasks"),"quiet"));root.append(p);}
  const q=section(root,"דורש תשומת לב");q.classList.add("today-queue");
  for(const t of pending.slice(1,3))row(q,t.title,"משימה פתוחה",btn("סקירה",()=>{if(selectOne("task",t.id)){renderSuggestions();choose("task.complete");}},"quiet"));
  if(pending.length>3)row(q,"משימות נוספות",String(pending.length-3)+" נוספות",btn("לכל המשימות",()=>openPage("tasks"),"quiet"));
  row(q,"תיבת קליטה",incoming.length+" פריטים ממתינים",btn("פתיחה",()=>openPage("inbox"),"quiet"));
  row(q,"תיקים",data.matters.length+" תיקים",btn("לכל התיקים",()=>openPage("matters"),"quiet"));
  return;
 }
 if(page==="inbox"){heading(root,"נכנס","פריטים המחכים לסיווג ולשיוך.");let p=section(root,"תיבת קליטה");for(const i of data.inbox)row(p,i.title,i.source,i.read?el("span","שויך","pill"):btn("קליטה ושיוך",()=>{model.capture(key,i.id);say("מסמך דמה נקלט");openPage("matter",i.matter);},"primary"));return;}
 if(page==="matters"){heading(root,"תיקים","תצוגה לפי עניין משפטי.");matterList(root,data.matters);return;}
 if(page==="create"){heading(root,"פתיחת תיק","כדי לשמור על דמו בטוח, התיק החדש נוצר מנתונים סינתטיים בלבד.");let p=section(root,"תיק חדש");p.append(el("p","ייווצר תיק כללי במרחב הנוכחי בלבד."),btn("צור תיק דמה",()=>{let m=model.createMatter(key);openPage("matter",m.id);},"primary"));return;}
 if(page==="matter"){const m=data.matters.find(x=>x.id===matterId);if(!m){heading(root,"תיק אינו זמין");return;}root.append(btn("כל התיקים",()=>openPage("matters"),"quiet"));heading(root,m.title,m.number+" · "+m.type+" · "+m.person);docsList(root,data.documents.filter(d=>d.matter===m.id));taskList(root,data.tasks.filter(t=>t.matter===m.id));return;}
 if(page==="docs"){heading(root,"מסמכים","בחירה לפי סדר: גרסת מקור ואז גרסה חדשה.");docsList(root,data.documents);if(data.comparisons.length){let p=section(root,"השוואות אחרונות");for(const c of data.comparisons)row(p,c.oldTitle+" ← "+c.newTitle,c.changes.length+" שינויים",btn("פתיחה",()=>openPage("comparison",null,c.id)));}return;}
 if(page==="comparison"){const c=data.comparisons.find(x=>x.id===comparisonId);heading(root,"השוואת מסמכים","השוואת סעיפים מקומית על טקסט דמה; אינה מנוע השוואת המקור שבשרת.");if(!c)return;root.append(btn("חזרה למסמכים",()=>openPage("docs"),"quiet"));const p=section(root,c.changes.length+" שינויים");
 for(const change of c.changes){p.append(el("h3",change.id+" · "+change.title),el("p",change.numeric?"שינוי מספרי · דרושה סקירה":"שינוי תוכן · דרושה סקירה","muted"));let g=el("div",undefined,"compare");for(const [label,text,cls] of [["לפני",change.before,"old"],["אחרי",change.after,"new"]]){let side=el("div",undefined,"change-side");side.append(el("small",label),el("p",text??"—",cls));g.append(side);}p.append(g);}if(!c.changes.length)p.append(el("p","לא נמצאו הבדלים בסעיפי הדמה."));return;}
 if(page==="tasks"){heading(root,"משימות","סקירה לפני השלמה.");taskList(root,data.tasks);return;}
 if(page==="people"){heading(root,"אנשים","לקוחות וקולגות בסביבה הנוכחית.");let p=section(root,"אנשי קשר");for(const a of data.people)row(p,a.name,a.role,a.matter?btn("תיק קשור",()=>openPage("matter",a.matter)):null,a.initial);return;}
 if(page==="time"){heading(root,"זמן ומועדים","ארבע שכבות זמן נפרדות. לא מחושבים מועדים משפטיים מחייבים בדמו.");let p=section(root,"סוגי זמן");for(const [a,b] of [["יומן וזמינות","פגישות, זמינות ופגרות"],["מועדים משפטיים","מועדים לפי דין והחלטות"],["כרונולוגיית התיק","אירועים עובדתיים ומקורותיהם"],["מועדי רשויות","מסים, מכס והגשות"]])row(p,a,b);return;}
 if(page==="help"){heading(root,"עזרה","נסה לקלוט טיוטה, לפתוח תיק, להשוות שתי גרסאות ולהשלים משימה. כל הנתונים מתאפסים ברענון.");root.append(btn("חזרה להיום",()=>openPage("today"),"primary"));return;}
 heading(root,"כלים","פעולות מהירות וסביבות עבודה");let p=section(root,"כלים זמינים בדמו");for(const [a,b] of [["docs","מסמכים והשוואה"],["tasks","משימות"],["time","זמן ומועדים"],["inbox","קליטת מסמכים"],["help","הדרכה"]])row(p,b,"",btn("פתיחה",()=>openPage(a)));p.append(btn("איפוס נתוני דמה במרחב",()=>{model.reset(key);openPage("today");},"quiet"));
}
function renderNav(id,filter){let n=$(id);n.replaceChildren();for(const [p,l] of navs.filter(x=>!filter||filter.includes(x[0]))){let b=btn("",()=>openPage(p),"nav-button");b.append(icon(p),el("span",l));if(p===page||(page==="matter"&&p==="matters")||(page==="comparison"&&p==="docs"))b.setAttribute("aria-current","page");n.append(b);}}
function render(){let s=ctx.snapshot();$("privacy").setAttribute("aria-pressed",String(s.mode!=="normal"));$("lock").textContent=s.locked?"פתיחה בהדגמה":"נעילה";setOmni(omniOpen);$("query").value=s.query;$("review").replaceChildren();renderNav("desktop-nav");renderNav("mobile-nav",mobile);renderContent();renderSuggestions();}
$("workspace").addEventListener("change",()=>{key=$("workspace").value;ctx.switchWorkspace(WORKSPACES[key]);openPage("today");});
$("privacy").addEventListener("click",()=>{ctx.setMode(ctx.snapshot().mode==="normal"?"public":"normal");openPage("today");});
$("lock").addEventListener("click",()=>{if(ctx.snapshot().locked)ctx.unlockDemo();else ctx.lock();openPage("today");});
function applyTheme(){document.documentElement.dataset.theme=dark?"dark":"light";$("theme").setAttribute("aria-pressed",String(dark));$("theme").textContent=dark?"בהיר":"לילה";$("theme").title=dark?"מעבר למצב בהיר":"מעבר למצב לילה";}
applyTheme();
$("theme").addEventListener("click",()=>{themeOverride=true;dark=!dark;applyTheme();});
matchMedia("(prefers-color-scheme:dark)").addEventListener("change",e=>{if(!themeOverride){dark=e.matches;applyTheme();}});
$("omni-toggle").addEventListener("click",()=>{setOmni(!omniOpen);if(omniOpen)$("query").focus();});
$("reset").addEventListener("click",()=>{if(safe()){model.reset(key);openPage("today");}});
$("query").addEventListener("input",e=>{ctx.setQuery(e.target.value);$("review").replaceChildren();renderSuggestions();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&omniOpen&&$("omni").contains(document.activeElement)){setOmni(false);$("omni-toggle").focus();return;}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"&&safe()){e.preventDefault();setOmni(true);$("query").focus();}});
render();
