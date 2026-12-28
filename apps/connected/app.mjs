// @palma-gap documents.claim-analysis
// @palma-gap documents.comparison-workflow
import {semanticLabel} from "/packages/design-system/semantic.mjs";
import {mountLetterheads} from "/letterheads.mjs";
import {mountSignDrafts} from "/sign-drafts.mjs";
import {mountPartyDirectory} from "/party-directory.mjs";
import {mountMatterCommercial} from "/matter-commercial.mjs";
import {mountFinanceTerms} from "/finance-terms.mjs";
import {mountConnectedTime} from "/time-live-view.mjs";
import {mountCalendar} from "/calendar.mjs";
import {mountEvidenceReader} from "/evidence-reader.mjs";
import {attentionRoute} from "/packages/design-system/attention-policy.mjs";
import {mountCapture} from "/capture.mjs";
import {skeleton,motionControl,motionEnter,cancelMotion} from "/packages/design-system/flow.mjs";
import {createReadScope,startCascade} from "/packages/design-system/cascade.mjs";
import {discover,propose,executeReviewed} from "/packages/omnisurface/engine.mjs";
import {createContext} from "/packages/omnisurface/context.mjs";
const $=id=>document.getElementById(id);
let ctx=null,active=null,data=null,generation=0,busy=false,readScope=null,stopSkeletons=[],searchAbort=null,pendingIntake=null;
let disposeSigns=[];
let disposeCalendar=null,disposeCapture=null,disposeTime=null,disposeFinance=null,disposeExports=[],disposePeople=[];
const deadlineReads=new Set();
const route={palma_complete_task:"/api/complete-task",palma_request_comparison_in_workspace:"/api/compare"};
function el(tag,text){let e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function button(t,fn){let b=el("button",t);b.type="button";b.addEventListener("click",fn);return b;}
function status(t){$("status").textContent=t;}
async function api(path,p={},signal){const requestGeneration=generation;const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(p),cache:"no-store",credentials:"same-origin",redirect:"error",signal});if(signal?.aborted)throw new DOMException("Aborted","AbortError");if(!r.ok){if(r.status===401&&path!=="/api/login"&&generation===requestGeneration)clear();throw Error("הבקשה לא אושרה");}return r.json();}
function stopReads(){for(const d of disposeSigns)d();disposeSigns=[];for(const dispose of disposePeople)dispose();disposePeople=[];disposeTime?.();disposeTime=null;disposeFinance?.();disposeFinance=null;disposeCalendar?.();disposeCalendar=null;for(const dispose of disposeExports)dispose();disposeExports=[];disposeCapture?.();disposeCapture=null;for(const c of deadlineReads)c.abort();deadlineReads.clear();readScope?.close();readScope=null;searchAbort?.abort();searchAbort=null;for(const stop of stopSkeletons)stop();stopSkeletons=[];}
function clear(){cancelMotion($("app"));pendingIntake=null;stopReads();generation++;ctx=null;active=null;data=null;$("app").hidden=true;$("login").hidden=false;for(const id of ["matters","versions","suggestions","results","review","workspace"])$(id).replaceChildren();for(const id of ["query","matter","firm","password","email","client-name","intake-title"])$(id).value="";}
async function workspaces(preferred,known){const t=generation;let list=known??await api("/api/workspaces");if(t!==generation||!ctx)return;const select=$("workspace");select.replaceChildren();for(const w of list){let o=el("option",w.name);o.value=w.id;select.append(o);}if(preferred&&list.some(x=>x.id===preferred))select.value=preferred;if(!select.value)throw Error("אין מרחב זמין");await load(select.value);}
async function load(w){
 cancelMotion($("app"));stopReads();const scope=createReadScope();readScope=scope;
 if(active!==w)pendingIntake=null;generation++;const t=generation;active=w;data=null;ctx.switchWorkspace(w);$("query").value="";$("matter").value="";$("firm").value="";$("client-name").value="";$("intake-title").value="";
 const current=()=>scope.active&&readScope===scope&&generation===t&&ctx!==null&&active===w;
 for(const id of ["matters","versions","suggestions","results","review"])$(id).replaceChildren();
 const stopPrimary=skeleton($("matters")),stopSecondary=skeleton($("versions"));stopSkeletons=[stopPrimary,stopSecondary];status("טוען מרחב עבודה");
 const fetchVersions=signal=>api("/api/workspace-versions",{workspace:w},signal);
 const cycle=startCascade(scope,signal=>api("/api/workspace-core",{workspace:w},signal),fetchVersions);
 function secondaryError(){
  $("versions").replaceChildren(el("h2","גרסאות מאושרות להשוואה"),el("p","טעינת הגרסאות לא הושלמה. אפשר להמשיך לעבוד בתיקים."));
  const retry=button("טען גרסאות מחדש",async()=>{if(!current()||retry.disabled)return;retry.disabled=true;const done=skeleton($("versions"));stopSkeletons.push(done);
   try{const result=await scope.read("secondary",fetchVersions);if(current()){done();acceptVersions(result);}}
   catch{if(current()){done();secondaryError();}}
   finally{done();}
  });$("versions").append(retry);
 }
 function acceptVersions(result){if(!current()||!data)return;if(result?.workspace!==w||!Array.isArray(result.versions))throw Error("Unexpected version response");data.versions=result.versions;renderVersions();status("גרסאות נטענו");}
 const primary=await cycle.primary;if(!current())return false;
 stopPrimary();
 if(!primary.ok||primary.value?.workspace?.id!==w||!Array.isArray(primary.value?.matters)||!Array.isArray(primary.value?.resources)){
  stopSecondary();scope.close();$("matters").append(el("p","הטעינה נכשלה"),button("נסה שוב",()=>load(w)));$("versions").replaceChildren();status("מרחב אינו זמין");return false;
 }
 data={...primary.value,versions:[]};renderMatters();suggestions();
 if(["firm","project"].includes(data.workspace.kind))disposePeople.push(peopleDirectory($("team"),{workspace:w,current}));
 disposeTime=mountConnectedTime($("time-live"),{workspace:w,api,current});
 disposeFinance=mountFinanceTerms($("finance-terms"),{workspace:w,api,current,onOpenMatter:id=>{
  if(!current())return;const panel=document.getElementById("matter-"+id),details=panel?.querySelector("details.matter-commercial");
  if(!details)return;details.open=true;details.querySelector("summary")?.focus({preventScroll:true});details.scrollIntoView({block:"nearest",behavior:"auto"});
 }});
 disposePeople.push(mountLetterheads($("letterheads"),{workspace:w,api,current}));
 disposePeople.push(mountPartyDirectory($("party-directory"),{workspace:w,api,current,matters:data.matters,onMatterChanged:()=>current()?load(w):null}));
 disposeCalendar=mountCalendar($("calendar"),{workspace:w,api,current});
 disposeCapture=mountCapture($("capture"),{workspace:w,workspaceName:$("workspace").selectedOptions[0]?.textContent??"מרחב נבחר",documents:data.resources.filter(r=>r.kind==="document").map(r=>({id:r.id,title:(data.matters.find(m=>m.id===r.matter_id)?.title??"תיק")+" · "+r.title})),api,current});
 status("תיקים ומשימות זמינים");
 void cycle.secondary.then(result=>{if(!current())return;stopSecondary();if(!result.ok){secondaryError();return;}try{acceptVersions(result.value);}catch{secondaryError();}});
 return true;
}
function choose(id){
 if(!ctx||!data||busy)return;let s=ctx.snapshot(),p=propose(id,s),out=$("review");out.replaceChildren();
 if(p.type==="select"){out.append(el("p","בחר את הפריטים המתאימים ברשימה."));return;}
 if(p.type!=="review"){out.append(el("p","יכולת זו עדיין אינה מחוברת בממשק המקומי."));return;}
 if(!ctx.setReview(p))return;
 for(const x of s.selection){let r=data.resources.find(r=>r.id===x.id),v=data.versions.find(v=>v.id===x.id);out.append(el("p",r?.title??(v?"גרסה "+v.version_no:"פריט")));}
 const ticket=ctx.ticket(),g=generation;
 out.append(button("אישור פעולה",async()=>{
  if(!ctx||!ctx.accepts(ticket)||g!==generation||busy)return;
  busy=true;
  try{const result=await executeReviewed({id,context:ctx.snapshot(),review:ctx.snapshot().review,confirmed:true},(name,p)=>{
    if(!route[name])throw Error("Unsupported action");
    return api(route[name],name==="palma_complete_task"?{workspace:p.p_workspace,task:p.p_resource}:{workspace:p.p_workspace,old:p.p_old,new:p.p_new});
   });
   if(g!==generation||!ctx||!ctx.accepts(ticket))return;
   if(result.status!=="accepted")throw Error("הפעולה נחסמה");
   if(id==="task.complete"){const w=active;const refreshed=await load(w);if(refreshed&&active===w&&ctx)status(result.value===true?"המשימה עודכנה בשרת":"המשימה כבר הושלמה");}
   else{out.replaceChildren(el("p","בקשת השוואה נוצרה. אין עדיין עיבוד אוטומטי בממשק."),button("בדוק סטטוס",async()=>{try{const j=await api("/api/comparison",{workspace:active,job:result.value});if(g===generation)status("מצב השוואה: "+j.state);}catch{status("לא ניתן לקבל סטטוס");}}));}
  }catch{if(g===generation)status("הפעולה לא הושלמה");}finally{busy=false;}
 }));
 motionEnter(out,"menu");
}
function suggestions(){if(!ctx)return;let out=$("suggestions");out.replaceChildren();for(const x of discover(ctx.snapshot().query,ctx.snapshot()))out.append(button(x.label,()=>choose(x.id)));}
function select(kind,id){if(ctx.setSelection([{kind,id,workspace:active}])){for(const cb of $("versions").querySelectorAll("input[type=checkbox]"))cb.checked=false;suggestions();$("review").replaceChildren();}}
function deadlinePanel(m){
 const w=active,g=generation,root=el("details"),summary=el("summary","מועדים — רישום ידני"),content=el("div"),list=el("div"),notice=el("p");
 root.classList.add("palma-disclosure");root.append(summary,content);notice.setAttribute("role","status");
 const current=()=>ctx!==null&&generation===g&&active===w&&root.isConnected&&root.open;
 let controller=null,operation=false,pending=null,cursor=null;
 const form=el("form");
 function field(label,type,max){
  const wrapper=el("label",label+" "),input=el("input");input.type=type;input.required=true;input.autocomplete="off";if(max)input.maxLength=max;wrapper.append(input);const line=el("p");line.append(wrapper);form.append(line);return input;
 }
 const title=field("שם המועד","text",240),date=field("תאריך לפי המקור","date"),source=field("הפניה למקור (דמה)","text",500);
 date.min="1900-01-01";date.max="9999-12-31";
 const save=el("button","רישום לבדיקה");save.type="submit";form.append(save);
 content.append(el("p","תאריך ידני בלבד, ללא חישוב משפטי. אימות הוא סימון שבוצעה בדיקה ידנית, לא אישור משפטי או אסמכתה לביצוע."),form,notice,list);
 async function page(after=null){
  controller?.abort();const c=new AbortController();controller=c;deadlineReads.add(c);cursor=after;list.replaceChildren(el("p","טוען מועדים"));
  try{
   const result=await api("/api/deadlines",{workspace:w,matter:m.id,after},c.signal);
   if(!current()||c.signal.aborted||controller!==c)return;
   if(!Array.isArray(result?.items))throw Error();
   list.replaceChildren();
   if(!result.items.length)list.append(el("p","אין מועדים בעמוד זה."));
   for(const row of result.items){
    const item=el("section"),heading=el("p");heading.append(el("bdi",row.title),document.createTextNode(" · "),el("bdi",row.due_date));item.append(heading);
    const src=el("p","מקור: ");src.append(el("bdi",row.source_ref));item.append(src,el("p",row.verified_at?"סומן כנבדק ידנית":"ממתין לבדיקה ידנית"));
    if(!row.verified_at){
     const label=el("label"),check=el("input");check.type="checkbox";label.append(motionControl(check,"checkbox"),document.createTextNode(" בדקתי את התאריך ואת המקור המוצגים"));
     const verify=button("אישור בדיקה ידנית",async()=>{
      if(!current()||operation||!check.checked)return;
      operation=true;verify.disabled=true;
      try{await api("/api/verify-deadline",{workspace:w,matter:m.id,deadline:row.id,confirmed:true});if(current()){notice.textContent="הבדיקה נרשמה";await page(cursor);}}
      catch{if(current())notice.textContent="הבדיקה לא אומתה; טען מחדש לפני ניסיון חוזר.";}
      finally{operation=false;verify.disabled=!check.checked;}
     });verify.disabled=true;check.addEventListener("change",()=>verify.disabled=!check.checked||operation);item.append(label,verify);
    }
    list.append(item);
   }
   if(after)list.append(button("לעמוד הראשון",()=>page()));
   if(result.next)list.append(button("העמוד הבא — יש מועדים נוספים",()=>page(result.next)));
  }catch{if(current()&&!c.signal.aborted){list.replaceChildren(el("p","לא ניתן לטעון מועדים."),button("נסה שוב",()=>page(after)));}}
  finally{deadlineReads.delete(c);}
 }
 form.addEventListener("submit",async e=>{
  e.preventDefault();if(!current()||operation||!form.reportValidity())return;
  const payload={workspace:w,matter:m.id,title:title.value.trim(),due:date.value,source:source.value.trim()};
  if(!payload.title||!payload.source)return;
  const key=JSON.stringify(payload);if(!pending||pending.key!==key)pending={key,request:crypto.randomUUID()};
  operation=true;save.disabled=true;
  try{
   await api("/api/record-deadline",{...payload,request:pending.request});
   if(!current())return;
   pending=null;form.reset();notice.textContent="המועד נרשם וממתין לבדיקה.";await page();
  }catch{if(current())notice.textContent="הרישום לא אומת. ניסיון חוזר עם אותם פרטים ישתמש באותו מזהה בקשה.";}
  finally{operation=false;save.disabled=false;}
 });
 root.addEventListener("toggle",()=>{if(root.open)void page();else{controller?.abort();list.replaceChildren();}});
 return root;
}
// Authenticated local preview: no screenshot detection on the web.
function professionalAuditPanel(m){
 const root=el("section"),w=active,g=generation,controller=new AbortController();
 deadlineReads.add(controller);
 const valid=()=>!controller.signal.aborted&&generation===g&&active===w&&ctx!==null&&root.isConnected;
 const log=el("div"),msg=el("p"),actions=el("div");
 msg.setAttribute("role","status");let working=false;
 const filter=el("select");filter.setAttribute("aria-label","סינון ביקורת מקצועית");
 for(const [value,label] of [["all","כל האירועים"],["capture","צילומי מסך מדווחים"],["export","ייצוא"],["tasks","משימות וביטול"],["resources","יצירת פריטים"],["review","ביקורת טענות ומקורות"]]){const o=el("option",label);o.value=value;filter.append(o);}
 let next=null;
 const more=button("אירועים קודמים",()=>readPage(false));more.hidden=true;
 const refresh=button("רענון ביקורת מקצועית",()=>readPage(true));
 async function readPage(reset){
  if(!valid()||working||(!reset&&!next))return;working=true;refresh.disabled=true;filter.disabled=true;more.disabled=true;
  const selected=filter.value,before=reset?null:next;
  if(reset){next=null;more.hidden=true;log.replaceChildren();}
  msg.textContent="טוען ביקורת";
  try{
   const r=await api("/api/audit-explorer",{workspace:w,matter:m.id,category:selected,before},controller.signal);
   if(!valid())return;if(!Array.isArray(r?.items)||r.items.length>50)throw Error();
   for(const e of r.items){
    const label=({"capture.reported":"דיווח אפליקציה על צילום (לא אימות צילום)","matter.summary.generated":"תקציר תיק נוצר · לא אישור מסירה","resource.created":"נוצר פריט בתיק","task.completed":"הושלמה משימה","task.completion_undone":"בוטלה השלמת משימה","task.completion_redone":"בוצעה מחדש השלמת משימה","review.candidate.created":"נוצרה טיוטת ביקורת","review.source.opened":"התבקש מקור לבדיקה","review.claim.decided":"נרשמה החלטת ביקורת","review.internal.completed":"הושלמה ביקורת פנימית"})[e.kind]??"אירוע מערכת";
    const detail=el("details"),summary=el("summary",label+" · "+new Date(e.received_at).toLocaleString("he-IL"));detail.append(summary,el("p","מזהה: "+e.id),el("p","גורם: "+e.actor),el("p","מקור: "+e.source));
    detail.append(el("p","זמן קליטה בשרת: "+new Date(e.received_at).toLocaleString("he-IL")));if(e.kind==="capture.reported")detail.append(el("p",e.reported_at?"זמן צילום מדווח (שעון המכשיר): "+new Date(e.reported_at).toLocaleString("he-IL"):"זמן צילום מדווח: לא זמין"));if(e.content_sha256)detail.append(el("p","SHA-256: "+e.content_sha256));log.append(detail);
   }
   if(reset&&!r.items.length)log.append(el("p","אין אירועים זמינים"));
   next=r.next??null;more.hidden=!next;msg.textContent="הוצגו "+log.querySelectorAll("details").length+" אירועים מורשים.";
  }catch{if(valid())msg.textContent="טעינת הביקורת לא הושלמה";}finally{working=false;if(valid()){refresh.disabled=false;filter.disabled=false;more.disabled=false;}}
 }
 filter.addEventListener("change",()=>readPage(true));
 const start=button("ייצוא תקציר תיק",()=>{
  if(!valid()||working)return;actions.replaceChildren(el("p","התקציר כולל כותרת התיק ומשימות/מסמכים שמותר לראות. אינו כולל תוכן מסמכים. פעולת יצירת הקובץ מתועדת."));
  const confirm=button("אישור והפקת תקציר",async()=>{
   if(!valid()||working)return;working=true;confirm.disabled=true;start.disabled=true;
   try{
    const payload=await api("/api/matter-summary",{workspace:w,matter:m.id,confirmed:true},controller.signal);
    if(!valid())return;if(payload?.schema!=="palma.matter-summary.v1"||payload.matter?.id!==m.id||!payload.receipt||typeof payload.export_text!=="string"||!/^([a-f0-9]{64})$/.test(payload.sha256))throw Error();
    const computed=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(payload.export_text))),x=>x.toString(16).padStart(2,"0")).join("");
    if(!valid())return;if(computed!==payload.sha256)throw Error("receipt mismatch");
    actions.replaceChildren();const save=button("שמירת JSON",()=>{
     if(!valid())return;
     const url=URL.createObjectURL(new Blob([payload.export_text],{type:"application/json"}));
     const link=el("a");link.href=url;link.download="palma-summary-"+payload.receipt+".json";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
     actions.replaceChildren();msg.textContent="נשלחה בקשת שמירה. אין אישור שהקובץ נשמר.";
    });actions.append(save,button("ביטול",()=>actions.replaceChildren()));msg.textContent="התקציר נוצר ותועד; SHA-256: "+payload.sha256+". עותק עדיין לא נמסר.";
    setTimeout(()=>{if(valid()&&actions.contains(save))actions.replaceChildren();},60000);
   }catch{if(valid())msg.textContent="הייצוא לא הושלם";}finally{working=false;if(valid())start.disabled=false;}
  });actions.append(confirm,button("ביטול",()=>actions.replaceChildren()));
 });
 root.append(el("h4","צילום, ייצוא וביקורת"),el("p","זיהוי צילום מסך אינו זמין בדפדפן. ניתן להפיק תקציר מתועד."),start,filter,refresh,msg,actions,log,more);
 return root;
}

// Connected data only. No directory cache or client-side authorization.
const roles={owner:"בעלים",admin:"מנהל משרד",lawyer:"עורך דין",staff:"עובד"};
function peopleDirectory(root,{workspace,matter=null,current}){
 const heading=el(matter?"h4":"h2",matter?"משתתפים בתיק":"צוות המשרד");
 const output=el("div"),notice=el("p");notice.setAttribute("role","status");
 const controller=new AbortController();let cursor=null,working=false;
 const valid=()=>!controller.signal.aborted&&current()&&root.isConnected;
 const loadPage=async(reset=false)=>{
  if(!valid()||working)return;
  working=true;open.disabled=true;more.disabled=true;
  if(reset){cursor=null;output.replaceChildren();}
  notice.textContent="טוען רשימה";
  try{
   const r=await api(matter?"/api/matter-people-page":"/api/team-page",{workspace,matter,after:cursor},controller.signal);
   if(!valid())return;
   if(r?.workspace!==workspace||r.matter!==matter||!Array.isArray(r.items)||r.items.length>50||!(r.next===null||typeof r.next==="string"))throw Error("Invalid directory");
   for(const person of r.items){
    const row=el("div"),identity=el("bdi",person.email||"כתובת לא זמינה");
    row.className="row-item";row.append(identity,el("span",roles[person.role]||"תפקיד לא ידוע"));
    if(!matter)row.append(el("span",person.active?"פעיל":"לא פעיל"));
    if(matter&&person.can_share)row.append(el("span","מורשה לשתף"));
    output.append(row);
   }
   cursor=r.next;more.hidden=cursor===null;
   notice.textContent=output.childElementCount?"הרשימה נטענה":"אין משתתפים להצגה";
  }catch{if(valid()){output.replaceChildren();cursor=null;more.hidden=true;notice.textContent="הרשימה אינה זמינה או שאין לך הרשאה להציגה";}}
  finally{working=false;if(valid()){open.disabled=false;more.disabled=false;}}
 };
 const open=button("הצגת הרשימה",()=>loadPage(true)),more=button("טעינת נוספים",()=>loadPage());more.hidden=true;
 root.replaceChildren(heading,open,notice,output,more);
 return ()=>{controller.abort();root.replaceChildren();};
}

function renderMatters(){
 $("matters").replaceChildren(el("h2","תיקים ומשימות"));
 for(const m of data.matters){
  let panel=el("section");panel.className="panel";panel.id="matter-"+m.id;panel.append(el("h3",m.title));
  const intake=data.intakes?.find(x=>x.matter_id===m.id);if(intake){const line=el("p","לקוח: ");line.append(el("bdi",intake.client_name));panel.append(line);}
  for(const r of data.resources.filter(r=>r.matter_id===m.id)){let row=el("div");row.className="palma-resource-row";row.append(el("span",r.title),semanticLabel(document,r.kind==="task"?(r.status==="completed"?"success":"review"):"document",r.kind==="task"?(r.status==="completed"?"הושלמה":"משימה"):"מסמך",{pill:true}));if(r.kind==="task"&&r.status!=="completed")row.append(button("סקירה והשלמה",()=>{select("task",r.id);choose("task.complete");}));panel.append(row);}
  const input=el("input");input.maxLength=240;input.placeholder="כותרת סינתטית";input.setAttribute("aria-label","כותרת משימה או מסמך בתיק "+m.title);
  const create=kind=>async()=>{if(!input.value.trim()||busy)return;busy=true;const g=generation;try{await api("/api/create-"+kind,{workspace:active,matter:m.id,title:input.value});if(g===generation)await load(active);}catch{status("יצירת הפריט נכשלה");}finally{busy=false;}};
  panel.append(input,button("משימה חדשה",create("task")),button("רשומת מסמך",create("document")));panel.append(deadlinePanel(m),professionalAuditPanel(m));const people=el("section");panel.append(people);const g=generation,w=active;disposePeople.push(peopleDirectory(people,{workspace:w,matter:m.id,current:()=>ctx!==null&&active===w&&generation===g}));const commercial=el("section");panel.append(commercial);disposePeople.push(mountMatterCommercial(commercial,{workspace:w,matter:m.id,api,current:()=>ctx!==null&&active===w&&generation===g}));$("matters").append(panel);
 }
}

// Explicit version, short-lived memory-only copy. No promise of external delivery or recall.
function exportControl(v){
 const root=el("div"),w=active,g=generation,controller=new AbortController();
 const valid=()=>!controller.signal.aborted&&g===generation&&active===w&&ctx!==null&&root.isConnected;
 let file=null,timer=null,working=false;
 const msg=el("p");msg.setAttribute("role","status");
 const controls=el("div");
 const forget=()=>{file=null;clearTimeout(timer);controls.replaceChildren();};
 const dispose=()=>{controller.abort();forget();root.replaceChildren();};
 disposeExports.push(dispose);
 const open=button("שיתוף או שמירת מקור",async()=>{
  if(!valid()||working)return;forget();working=true;open.disabled=true;msg.textContent="בודק הרשאת ייצוא";
  try{
   const r=await api("/api/preview-original-export",{workspace:w,version:v.id},controller.signal);
   if(!valid())return;
   if(r?.workspace!==w||r.version!==v.id||r.document!==v.document_id||r.number!==v.version_no)throw Error();
   msg.textContent="גרסה "+r.number+" · "+Math.ceil(r.bytes/1024)+" KiB · עותק מקורי. לאחר הוצאתו לא ניתן לבטל את מסירת העותק.";
   const prepare=button("אישור הכנת עותק",async()=>{
    if(!valid()||working)return;working=true;open.disabled=true;prepare.disabled=true;msg.textContent="מאמת ומכין עותק";
    try{
     const res=await fetch("/api/original-export",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({workspace:w,version:v.id,confirmed:true}),cache:"no-store",credentials:"same-origin",redirect:"error",signal:controller.signal});
     if(!res.ok||res.headers.get("X-Palma-Version")!==v.id||res.headers.get("X-Palma-Original-Mime")!==r.mime||Number(res.headers.get("Content-Length"))!==r.bytes)throw Error();
     const blob=await res.blob();if(!valid())return;if(blob.size!==r.bytes)throw Error();
     const ext={"application/pdf":"pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document":"docx","image/jpeg":"jpg","image/png":"png"}[r.mime];if(!ext)throw Error();
     file=new File([blob],"palma-"+v.id+"-v"+r.number+"."+ext,{type:r.mime});
     controls.replaceChildren();msg.textContent="העותק אומת והוכן במכשיר. בחר שמירה או שיתוף.";
     const download=button("שמירת קובץ",()=>{
      if(!valid()||!file)return;
      const url=URL.createObjectURL(file),a=el("a");a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
      forget();msg.textContent="בקשת שמירה נמסרה לדפדפן; אין אישור שהקובץ נשמר.";
     });
     controls.append(download);
     if(typeof navigator.share==="function"&&typeof navigator.canShare==="function"&&navigator.canShare({files:[file]})){
      controls.append(button("שיתוף במכשיר",async()=>{
       if(!valid()||!file)return;const selected=file;forget();
       try{await navigator.share({files:[selected]});if(valid())msg.textContent="בקשת השיתוף הושלמה במכשיר; אין אישור מסירה לנמען.";}
       catch(e){if(valid())msg.textContent=e.name==="AbortError"?"השיתוף בוטל או לא הושלם.":"השיתוף לא הושלם. אפשר להכין עותק לשמירה.";}
      }));
     }
     controls.append(button("ביטול",()=>{forget();msg.textContent="העותק הזמני שוחרר.";}));
     timer=setTimeout(()=>{if(valid()){forget();msg.textContent="תוקף העותק הזמני פג. יש להכין עותק מחדש."; }},60000);
    }catch{if(valid()){forget();msg.textContent="לא ניתן להכין עותק מאומת.";}}
    finally{working=false;if(valid())open.disabled=false;}
   });controls.append(prepare,button("ביטול",()=>{forget();msg.textContent="הפעולה בוטלה."; }));
  }catch{if(valid())msg.textContent="ייצוא הגרסה אינו זמין או אינו מורשה.";}
  finally{working=false;if(valid())open.disabled=false;}
 });
 root.append(open,msg,controls);return root;
}

// Evidence projection: lazy load, scope-bound and discarded on workspace/logout.
function evidenceControl(v){
 const root=el("section"),w=active,g=generation,controller=new AbortController();
 const valid=()=>!controller.signal.aborted&&g===generation&&active===w&&ctx!==null&&root.isConnected;
 const details=el("div"),notice=el("p");notice.setAttribute("role","status");
 const open=button("שרשרת מקור וגרסאות",async()=>{
  if(!valid()||open.disabled)return;
  if(details.childNodes.length){details.replaceChildren();notice.textContent="";return;}
  open.disabled=true;notice.textContent="טוען תיעוד מקור";
  try{
   const r=await api("/api/document-evidence",{workspace:w,version:v.id},controller.signal);
   if(!valid())return;
   if(r?.schema!=="palma.evidence.timeline.v1"||r.workspace!==w||r.version!==v.id||r.document!==v.document_id||!Array.isArray(r.events)||!Array.isArray(r.digests)||r.events.length>100)throw Error();
   details.append(el("p","גרסה "+r.version_no+" · תיעוד קיים בלבד, לא אישור משפטי"));
   for(const e of r.events){
    const name=({"version.reserved":"נפתחה גרסת מסמך","version.finalized":"גרסה נקלטה","scan.accepted":"בדיקת קובץ דווחה כתקינה","scan.rejected":"הקובץ נדחה בבדיקה","scan.finished":"בדיקה הסתיימה","extraction.published":"פורסם תוצר חילוץ","original_export.authorized":"אושר ייצוא מקור (לא אישור מסירה)"})[e.kind]??"אירוע";
    const d=el("details");d.append(el("summary",name+" · "+new Date(e.at).toLocaleString("he-IL")),el("p","מקור: "+e.assurance));
    if(e.artifact_sha256)d.append(el("p","SHA-256 תוצר: "+e.artifact_sha256));details.append(d);
   }
   const hashes=el("details");hashes.append(el("summary","טביעות אצבע של המקור"));
   for(const h of r.digests)hashes.append(el("p",h.algorithm+" · "+h.digest));details.append(hashes);
   notice.textContent="עד 100 אירועים. ייצוא של המשתמש הנוכחי בלבד; ללא תוכן מסמך.";
  }catch{if(valid())notice.textContent="לא ניתן לטעון את שרשרת המקור";}finally{if(valid())open.disabled=false;}
 });
 disposeExports.push(()=>{controller.abort();details.replaceChildren();root.replaceChildren();});
 root.append(open,notice,details);return root;
}

// P0 local preview: intentional claim review, not an AI generator or legal certification.
function standaloneEvidenceReader(v){
 const w=active,g=generation,controller=new AbortController();
 const root=mountEvidenceReader({workspace:w,version:v.id,request:p=>api("/api/evidence-reader",{workspace:w,...p},controller.signal),valid:()=>!controller.signal.aborted&&generation===g&&active===w&&ctx!==null});
 disposeExports.push(()=>{controller.abort();root.replaceChildren();});return root;
}
function claimReviewControl(v){
 const root=el("section"),w=active,g=generation,controller=new AbortController(),body=el("div"),notice=el("p");
 notice.setAttribute("role","status");body.hidden=true;
 const valid=()=>!controller.signal.aborted&&g===generation&&active===w&&ctx!==null&&root.isConnected;
 let working=false,epoch=0,selected=null,position=0,pending=null,editing=false;
 const call=(path,payload)=>api(path,{workspace:w,...payload},controller.signal);
 const labels={accept:"התקבל בביקורת",correct:"דורש תיקון",reject:"נדחה",needs_source:"נדרש מקור",defer:"נדחה להמשך"};
 async function run(fn){
  if(!valid()||working)return;working=true;notice.textContent="";
  try{return await fn();}catch{if(valid()){notice.textContent="הפעולה לא אומתה. בדוק הרשאות וגרסה, או נסה שוב.";}}
  finally{working=false;}
 }
 async function list(){
  selected=null;position=0;editing=false;
  const rows=await call("/api/list-reviews",{version:v.id});if(!valid()||body.hidden)return;
  if(!Array.isArray(rows))throw Error();body.replaceChildren(el("p","סקירה יזומה של טענות על בסיס חילוץ טקסט. אין כאן מנוע AI פעיל או אישור משפטי."));
  body.append(button("טיוטת ביקורת חדשה",()=>editor(null)));
  for(const r of rows)body.append(button((r.current?"טיוטה":"גרסה היסטורית")+" · "+new Date(r.created_at).toLocaleString("he-IL")+(r.previously_approved?" · סקירה הושלמה בעבר":""),()=>run(()=>show(r.id,0))));
  if(!rows.length)body.append(el("p","אין טיוטות ביקורת."));
 }
 function editor(previous){
  epoch++;const local=epoch;pending=null;editing=true;body.replaceChildren(el("h4",previous?"גרסה מתוקנת חדשה":"טיוטת ביקורת ידנית"));
  const rows=el("div");let inputs=[];
  function add(){
   if(inputs.length>=4)return;
   const field=el("fieldset"),legend=el("legend","טענה "+(inputs.length+1));
   const text=el("textarea");text.maxLength=600;text.setAttribute("aria-label","טקסט "+legend.textContent);
   const block=el("input");block.type="number";block.min="1";block.max="10000";block.value="1";block.setAttribute("aria-label","מספר מקטע "+legend.textContent);
   const quote=el("textarea");quote.maxLength=500;quote.setAttribute("aria-label","ציטוט מדויק "+legend.textContent);
   const source=el("p");
   const preview=button("הצג מקטע מקור",()=>run(async()=>{
    const n=Number(block.value);if(!Number.isInteger(n)||n<1||n>10000)throw Error();
    const r=await call("/api/review-source-block",{version:v.id,block:n});
    if(!valid()||body.hidden||epoch!==local)return;
    source.textContent="מקטע "+r.block+" מתוך "+r.count+" · חילוץ, לא מקור חזותי\n"+r.text+(r.truncated?"\n[תצוגה מקוצרת]":"");
   }));
   const use=el("p","הזן ציטוט מדויק מהחילוץ, או השאר אותו ריק אם לא נמצא מקור.");
   field.append(legend,text,block,preview,source,use,quote);rows.append(field);inputs.push({text,block,quote});
  }
  add();body.append(rows,button("הוסף טענה",add),button("שמור טיוטה",()=>run(async()=>{
   const claims=inputs.map(x=>({text:x.text.value.trim(),...(x.quote.value?{block:Number(x.block.value),quote:x.quote.value}:{})}));
   if(claims.some(x=>!x.text||x.text.length>600))throw Error();
   const key=JSON.stringify({previous,claims});if(!pending||pending.key!==key)pending={key,request:crypto.randomUUID()};
   const id=await call("/api/create-review",{version:v.id,request:pending.request,previous,claims});
   if(!valid()||body.hidden||epoch!==local)return;pending=null;await show(id,0);
  })),button("חזרה לרשימה",()=>run(list)));
 }
 async function show(id,index){
  const local=++epoch;const r=await call("/api/get-review",{revision:id});
  if(!valid()||body.hidden||epoch!==local)return;
  if(r?.id!==id||r.version!==v.id||!Array.isArray(r.claims)||r.claims.length<1)throw Error();
  selected=id;editing=false;position=Math.min(Math.max(index,0),r.claims.length-1);
  const c=r.claims[position],n=c.number,d=r.decisions.find(x=>x.claim_no===n),done=r.decisions.filter(x=>x.decision==="accept").length;
  body.replaceChildren(el("h4","סקירת טענה "+(position+1)+" מתוך "+r.claims.length),el("p",done+" טענות התקבלו · "+(r.current?"גרסה נוכחית":"גרסה היסטורית, אין אפשרות לאשר")));
  body.append(el("p",c.text),el("p",d?labels[d.decision]:"טרם נבדקה"));
  const source=el("div"),actions=el("div");body.append(source,actions);
  const canDecide=r.current&&!r.approval;
  function decisions(hasAnchor){
   actions.replaceChildren();if(!canDecide)return;
   for(const key of ["accept","correct","reject","needs_source","defer"]){
    if(key==="accept"&&!hasAnchor)continue;
    actions.append(button(labels[key],()=>run(async()=>{
     if(epoch!==local||body.hidden)return;
     await call("/api/review-decision",{revision:id,claim:n,seq:d?.seq??0,decision:key,digest:r.artifact_sha256});
     if(valid()&&!body.hidden&&epoch===local)await show(id,key==="defer"?Math.min(position+1,r.claims.length-1):position);
    })));
   }
  }
  body.append(button("בדיקת המקור",()=>run(async()=>{
   const x=await call("/api/review-anchor",{revision:id,claim:n});
   if(!valid()||body.hidden||epoch!==local)return;
   if(x.revision!==id||x.claim!==n||x.version!==v.id)throw Error();
   source.replaceChildren(el("h5","מקטע מחולץ · לא בדיקת המקור החזותי"),el("p",x.anchor?.quote??"אין מקור מקושר"));
   if(x.anchor){
    source.append(el("p","מקטע "+x.anchor.block+(x.anchor.page?" · עמוד "+x.anchor.page:x.anchor.paragraph?" · פסקה "+x.anchor.paragraph:"")));
    if(x.context&&typeof x.context.text==="string"){
     const chars=Array.from(x.context.text),start=x.context.quote_start-1,end=start+x.context.quote_length;
     if(Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&end<=chars.length&&chars.slice(start,end).join("")===x.anchor.quote){
      const p=el("p"),highlight=el("mark",chars.slice(start,end).join(""));p.dir="auto";
      p.append(document.createTextNode((x.context.before_truncated?"…":"")+chars.slice(0,start).join("")),highlight,document.createTextNode(chars.slice(end).join("")+(x.context.after_truncated?"…":"")));
      const context=el("details");context.append(el("summary","הקשר סביב הציטוט · טקסט מחולץ"),p);source.append(context);
     }
    }
   }
   if(x.anchor)source.append(mountEvidenceReader({workspace:w,version:v.id,anchor:x.anchor,request:p=>call("/api/evidence-reader",p),valid:()=>valid()&&!body.hidden&&epoch===local}));
   decisions(Boolean(x.anchor));
  })));
  if(!c.has_anchor)decisions(false);
  if(position>0)body.append(button("הקודם",()=>run(()=>show(id,position-1))));
  if(position<r.claims.length-1)body.append(button("הבא",()=>run(()=>show(id,position+1))));
  if(canDecide&&done===r.claims.length){
   const confirm=el("div");body.append(button("סקירה סופית",()=>{confirm.replaceChildren(el("p","אישור פנימי לגרסה זו בלבד. אינו אישור להגשה, מסירה או תקפות משפטית."),button("אישור השלמת ביקורת",()=>run(async()=>{await call("/api/complete-review",{revision:id,digest:r.artifact_sha256,confirmed:true});if(valid()&&!body.hidden&&epoch===local)await show(id,position);})),button("ביטול",()=>confirm.replaceChildren()));}),confirm);
  }
  if(r.approval)body.append(el("p",r.approval_current?"הביקורת הפנימית הושלמה":"אישור היסטורי בלבד — נדרשת סקירה מחודשת"));
  if(r.current)body.append(button("יצירת גרסה מתוקנת",()=>editor(id)));
  body.append(button("חזרה לרשימה",()=>run(list)));
  return true;
 }
 const open=button("ביקורת טענות ומקורות",()=>{
  if(working||!valid())return;
  if(body.hidden){body.hidden=false;void run(()=>selected?show(selected,position):list());}
  else{epoch++;editing=false;body.hidden=true;body.replaceChildren();notice.textContent=selected?"ניתן להמשיך מהטענה האחרונה שנפתחה.":"";pending=null;}
 });
 disposeExports.push(()=>{controller.abort();pending=null;root.replaceChildren();});
 root.append(open,notice,body);
 return {root,async openRevision(id,claim){
  if(!valid()||working||editing)return false;
  body.hidden=false;
  const ok=await run(()=>show(id,claim-1));
  if(!ok||!valid()||body.hidden)return false;
  const heading=body.querySelector("h4");if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:"nearest"});}
  return true;
 }};
}

// Quiet, user-initiated queue. No auto polling, popups, attention tracking or persisted case data.
function reviewInbox(controls){
 const root=el("section"),w=active,g=generation,controller=new AbortController();
 const valid=()=>!controller.signal.aborted&&g===generation&&active===w&&ctx!==null&&root.isConnected;
 const results=el("div"),statusLine=el("p");statusLine.setAttribute("role","status");
 let next=null,busyRead=false;const names={pending:"ממתין לבדיקה",needs_revision:"נדרש תיקון או מקור",ready_for_completion:"מוכן לסקירה סופית",source_changed:"המקור השתנה · אישור קודם אינו תקף"};
 const more=button("ביקורות קודמות",()=>read(false));more.hidden=true;
 const refresh=button("הצגת משימות ביקורת",()=>read(true));
 async function read(reset){
  if(!valid()||busyRead||(!reset&&!next))return;busyRead=true;refresh.disabled=true;more.disabled=true;
  if(reset){results.replaceChildren();next=null;more.hidden=true;}
  statusLine.textContent="טוען ביקורות";
  try{
   const r=await api("/api/review-inbox",{workspace:w,before:reset?null:next},controller.signal);
   if(!valid())return;if(r?.workspace!==w||!Array.isArray(r.items)||r.items.length>30)throw Error();
   for(const x of r.items){
    if(!Object.hasOwn(names,x.status)||!Number.isInteger(x.next_claim)||x.next_claim<1||x.next_claim>8)throw Error();
    const route=attentionRoute({kind:x.status==="source_changed"?"review.source_changed":"review.pending",workspace:w},{workspace:w,authorized:valid()});
    if(route.channel!=="queue"||!route.reveal)continue;
    const target=controls.get(x.version_id),title=data.resources.find(d=>d.id===x.document_id)?.title??"גרסת מסמך";
    const row=el("div");row.append(el("p",title+" · "+names[x.status]),el("p",x.accepted+" מתוך "+x.total+" טענות התקבלו"));
    const go=button(x.status==="source_changed"?"פתח סקירה היסטורית":"המשך ביקורת",async()=>{
     if(!valid()||!target)return;
     if(!await target.openRevision(x.id,x.next_claim)&&valid())statusLine.textContent="לא ניתן לפתוח את הביקורת כרגע. סיים עריכה פתוחה או רענן.";
    });go.disabled=!target;row.append(go);results.append(row);
   }
   next=r.next??null;more.hidden=!next;
   if(reset&&!r.items.length)results.append(el("p","אין ביקורות פתוחות במרחב זה."));
   statusLine.textContent="מוצגות "+results.children.length+" שורות. אין כאן אישור משפטי או תעדוף לפי דחיפות.";
  }catch{if(valid())statusLine.textContent="לא ניתן לטעון את מרכז הביקורת";}finally{busyRead=false;if(valid()){refresh.disabled=false;more.disabled=false;}}
 }
 root.append(el("h3","מרכז ביקורת"),el("p","סקירה מרוכזת ביוזמתך. לא ייפתחו התראות בזמן העבודה."),refresh,statusLine,results,more);
 disposeExports.push(()=>{controller.abort();root.replaceChildren();});return root;
}

function renderVersions(){
 for(const d of disposeSigns)d();disposeSigns=[];
 for(const dispose of disposeExports)dispose();disposeExports=[];
 const versions=$("versions"),controls=new Map();versions.replaceChildren(el("h2","גרסאות מאושרות להשוואה"),reviewInbox(controls));
 if(!data.versions.length)versions.append(el("p","אין גרסאות מוכנות. אפשר לקלוט ולתייק קובץ; עיבוד מתבצע בנפרד ב־Worker המקומי."));
 for(const v of data.versions){const label=el("label"),cb=el("input");cb.type="checkbox";cb.addEventListener("change",()=>{let s=ctx.snapshot().selection.filter(x=>x.kind==="version"&&x.id!==v.id);if(cb.checked)s.push({kind:"version",id:v.id,workspace:active});if(!ctx.setSelection(s))cb.checked=false;$("review").replaceChildren();suggestions();});label.classList.add("palma-select-row");label.append(motionControl(cb,"checkbox"),document.createTextNode((data.resources.find(r=>r.id===v.document_id)?.title??"מסמך")+" · "+v.version_no));const review=claimReviewControl(v);controls.set(v.id,review);versions.append(label,exportControl(v),evidenceControl(v),standaloneEvidenceReader(v),review.root);const source=data.resources.find(r=>r.id===v.document_id);if(source?.matter_id){const host=el("div"),w=active,g=generation;versions.append(host);disposeSigns.push(mountSignDrafts(host,{workspace:w,matter:source.matter_id,version:v.id,actor:ctx.snapshot().actor,api,current:()=>ctx!==null&&active===w&&generation===g}));}versions.append(el("p"));}
}
$("login-form").addEventListener("submit",async e=>{e.preventDefault();if(busy)return;busy=true;try{let a=await api("/api/login",{email:$("email").value,password:$("password").value});$("password").value="";let list=await api("/api/workspaces");if(!list.length)throw Error();ctx=createContext({actor:a.actor,session:crypto.randomUUID(),workspace:list[0].id});$("login").hidden=true;$("app").hidden=false;await workspaces(undefined,list);}catch{clear();status("ההתחברות נכשלה");}finally{busy=false;}});
$("logout").addEventListener("click",async()=>{clear();try{let x=await api("/api/logout");status(x.upstream?"נותקת":"החיבור המקומי נותק; יציאת Auth לא אומתה");}catch{status("התנתקות מקומית בלבד");}});
$("workspace").addEventListener("change",()=>{if(!ctx)return;if(disposeSigns.some(d=>d.hasUnsaved())&&!window.confirm("קיימות טיוטות חתימה שלא נשמרו או ששמירתן לא אומתה. לעבור מרחב ולנקות אותן?")){$("workspace").value=active;return;}void load($("workspace").value);});
for(const [form,path,input] of [["firm-form","/api/create-workspace","firm"],["matter-form","/api/create-matter","matter"]])$(form).addEventListener("submit",async e=>{e.preventDefault();if(busy||!ctx)return;busy=true;let g=generation;try{const v=await api(path,{workspace:active,name:$(input).value,title:$(input).value});$(input).value="";if(g===generation){if(input==="firm")await workspaces(v);else await load(active);}}catch{status("היצירה נכשלה");}finally{busy=false;}});
$("intake-form").addEventListener("submit",async e=>{
 e.preventDefault();if(busy||!ctx||!data)return;
 const workspace=active,title=$("intake-title").value.trim(),clientName=$("client-name").value.trim();
 if(!title||!clientName)return;
 const key=JSON.stringify([workspace,title,clientName]);
 if(!pendingIntake||pendingIntake.key!==key)pendingIntake={key,request:crypto.randomUUID()};
 const request=pendingIntake.request,g=generation;
 busy=true;
 try{
  const result=await api("/api/create-client-matter",{workspace,title,clientName,request});
  if(g!==generation||!ctx)return;
  if(typeof result!=="string")throw Error("Invalid response");
  pendingIntake=null;$("intake-title").value="";$("client-name").value="";
  try{const refreshed=await load(workspace);if(ctx&&active===workspace)status(refreshed?"הלקוח והתיק נשמרו יחד":"הקליטה אושרה; רענן את מרחב העבודה להצגה");}
  catch{if(ctx&&active===workspace)status("הקליטה אושרה; רענן את מרחב העבודה להצגה");}
 }catch{if(g===generation&&ctx)status("הקליטה לא אומתה. ניתן לנסות שוב עם אותם פרטים באותו סשן.");}
 finally{busy=false;}
});
$("query").addEventListener("input",()=>{searchAbort?.abort();searchAbort=null;if(ctx){ctx.setQuery($("query").value);$("review").replaceChildren();$("results").replaceChildren();suggestions();}});
$("search").addEventListener("click",async()=>{if(!ctx||!data)return;searchAbort?.abort();const controller=new AbortController();searchAbort=controller;let ticket=ctx.ticket(),g=generation;try{let rows=await api("/api/search",{workspace:active,query:$("query").value},controller.signal);if(controller.signal.aborted||g!==generation||!ctx?.accepts(ticket))return;$("results").replaceChildren(...rows.map(x=>el("p",x.label+" · "+x.kind)));}catch{if(!controller.signal.aborted&&g===generation&&ctx?.accepts(ticket))status("החיפוש נכשל");}finally{if(searchAbort===controller)searchAbort=null;}});

matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",e=>{if(e.matches)cancelMotion(document.documentElement);});
