import {skeleton} from "/packages/design-system/flow.mjs";
import {createReadScope,startCascade} from "/packages/design-system/cascade.mjs";
import {discover,propose,executeReviewed} from "/packages/omnisurface/engine.mjs";
import {createContext} from "/packages/omnisurface/context.mjs";
const $=id=>document.getElementById(id);
let ctx=null,active=null,data=null,generation=0,busy=false,readScope=null,stopSkeletons=[],searchAbort=null,pendingIntake=null;
const route={palma_complete_task:"/api/complete-task",palma_request_comparison_in_workspace:"/api/compare"};
function el(tag,text){let e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function button(t,fn){let b=el("button",t);b.type="button";b.addEventListener("click",fn);return b;}
function status(t){$("status").textContent=t;}
async function api(path,p={},signal){const requestGeneration=generation;const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(p),cache:"no-store",credentials:"same-origin",redirect:"error",signal});if(signal?.aborted)throw new DOMException("Aborted","AbortError");if(!r.ok){if(r.status===401&&path!=="/api/login"&&generation===requestGeneration)clear();throw Error("הבקשה לא אושרה");}return r.json();}
function stopReads(){readScope?.close();readScope=null;searchAbort?.abort();searchAbort=null;for(const stop of stopSkeletons)stop();stopSkeletons=[];}
function clear(){pendingIntake=null;stopReads();generation++;ctx=null;active=null;data=null;$("app").hidden=true;$("login").hidden=false;for(const id of ["matters","versions","suggestions","results","review","workspace"])$(id).replaceChildren();for(const id of ["query","matter","firm","password","email","client-name","intake-title"])$(id).value="";}
async function workspaces(preferred,known){const t=generation;let list=known??await api("/api/workspaces");if(t!==generation||!ctx)return;const select=$("workspace");select.replaceChildren();for(const w of list){let o=el("option",w.name);o.value=w.id;select.append(o);}if(preferred&&list.some(x=>x.id===preferred))select.value=preferred;if(!select.value)throw Error("אין מרחב זמין");await load(select.value);}
async function load(w){
 stopReads();const scope=createReadScope();readScope=scope;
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
 data={...primary.value,versions:[]};renderMatters();suggestions();status("תיקים ומשימות זמינים");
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
}
function suggestions(){if(!ctx)return;let out=$("suggestions");out.replaceChildren();for(const x of discover(ctx.snapshot().query,ctx.snapshot()))out.append(button(x.label,()=>choose(x.id)));}
function select(kind,id){if(ctx.setSelection([{kind,id,workspace:active}])){for(const cb of $("versions").querySelectorAll("input[type=checkbox]"))cb.checked=false;suggestions();$("review").replaceChildren();}}
function renderMatters(){
 $("matters").replaceChildren(el("h2","תיקים ומשימות"));
 for(const m of data.matters){
  let panel=el("section");panel.className="panel";panel.append(el("h3",m.title));
  const intake=data.intakes?.find(x=>x.matter_id===m.id);if(intake){const line=el("p","לקוח: ");line.append(el("bdi",intake.client_name));panel.append(line);}
  for(const r of data.resources.filter(r=>r.matter_id===m.id)){let row=el("p",r.title+" · "+(r.status==="completed"?"הושלמה":r.kind==="task"?"משימה":"מסמך"));if(r.kind==="task"&&r.status!=="completed")row.append(button("סקירה והשלמה",()=>{select("task",r.id);choose("task.complete");}));panel.append(row);}
  const input=el("input");input.maxLength=240;input.placeholder="כותרת סינתטית";input.setAttribute("aria-label","כותרת משימה או מסמך בתיק "+m.title);
  const create=kind=>async()=>{if(!input.value.trim()||busy)return;busy=true;const g=generation;try{await api("/api/create-"+kind,{workspace:active,matter:m.id,title:input.value});if(g===generation)await load(active);}catch{status("יצירת הפריט נכשלה");}finally{busy=false;}};
  panel.append(input,button("משימה חדשה",create("task")),button("רשומת מסמך",create("document")));$("matters").append(panel);
 }
}
function renderVersions(){
 const versions=$("versions");versions.replaceChildren(el("h2","גרסאות מאושרות להשוואה"));
 if(!data.versions.length)versions.append(el("p","אין גרסאות מוכנות. העלאה וסריקה עדיין אינן מחוברות בממשק."));
 for(const v of data.versions){const label=el("label"),cb=el("input");cb.type="checkbox";cb.addEventListener("change",()=>{let s=ctx.snapshot().selection.filter(x=>x.kind==="version"&&x.id!==v.id);if(cb.checked)s.push({kind:"version",id:v.id,workspace:active});if(!ctx.setSelection(s))cb.checked=false;$("review").replaceChildren();suggestions();});label.append(cb,document.createTextNode((data.resources.find(r=>r.id===v.document_id)?.title??"מסמך")+" · "+v.version_no));versions.append(label,el("p"));}
}
$("login-form").addEventListener("submit",async e=>{e.preventDefault();if(busy)return;busy=true;try{let a=await api("/api/login",{email:$("email").value,password:$("password").value});$("password").value="";let list=await api("/api/workspaces");if(!list.length)throw Error();ctx=createContext({actor:a.actor,session:crypto.randomUUID(),workspace:list[0].id});$("login").hidden=true;$("app").hidden=false;await workspaces(undefined,list);}catch{clear();status("ההתחברות נכשלה");}finally{busy=false;}});
$("logout").addEventListener("click",async()=>{clear();try{let x=await api("/api/logout");status(x.upstream?"נותקת":"החיבור המקומי נותק; יציאת Auth לא אומתה");}catch{status("התנתקות מקומית בלבד");}});
$("workspace").addEventListener("change",()=>{if(ctx)void load($("workspace").value);});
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
