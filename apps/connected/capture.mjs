// Local synthetic connected preview. No persistent local file cache or native share target.
import {motionEnter,cancelMotion} from "/packages/design-system/flow.mjs";
const MAX=25*1024*1024;
const MIME=new Set(["application/pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document","image/jpeg","image/png"]);
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const states={awaiting_upload:"ממתין להעלאה או לאימות הקבלה",received_quarantined:"נקלט בהסגר — טרם נסרק",expired:"פג תוקף ההקצאה",queued:"ממתין להעתקה",copying:"מתבצעת העתקה",received_processing:"הועבר להסגר המסמכים — ממתין לעיבוד",ready_for_review:"מוכן לסקירה",needs_attention:"נדרש טיפול"};
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
function button(text,action){const b=el("button",text);b.type="button";b.addEventListener("click",action);return b;}
function state(r){return states[r?.state]??"לא ניתן לאמת סטטוס";}
function same(r,w,p){return r?.workspace===w&&r.request===p&&ID.test(r.item??"");}
export function mountCapture(root,{workspace,workspaceName,documents,api,current}){
 const ctrl=new AbortController();let alive=true,operation=false,pending=null,refreshNo=0;
 const valid=()=>alive&&!ctrl.signal.aborted&&current();
 const call=(path,p={})=>{if(!valid())throw Error("scope closed");return api(path,{workspace,...p},ctrl.signal);};
 const title=el("h2","קליטה מהירה"),scope=el("p","שמירה לתיבת הנכנס הפרטית במרחב: ");scope.append(el("bdi",workspaceName));
 const picker=el("input");picker.type="file";picker.id="capture-file";picker.accept=[...MIME].join(",");
 const label=el("label","בחירת קובץ בדיקה");label.htmlFor=picker.id;
 const drop=el("div","אפשר גם לגרור לכאן קובץ אחד");drop.className="capture-drop";
 const selected=el("p","לא נבחר קובץ");
 const note=el("p","PDF, DOCX, JPEG או PNG · עד 25 MiB · הקובץ נשמר בהסגר. אין תצוגה מקדימה לפני עיבוד.");
 note.className="capture-note";
 const live=el("p");live.setAttribute("role","status");live.setAttribute("aria-live","polite");
 const list=el("div");list.id="capture-list";list.setAttribute("aria-label","פריטי קליטה");
 const save=button("שמירה בפאלמה",()=>void capture());save.className="primary";
 const discard=button("שחרור הבחירה המקומית",()=>{if(!valid()||operation)return;if(pending?.started&&!window.confirm("ייתכן שהקובץ כבר נקלט בשרת. שחרור הבחירה המקומית אינו מוחק את הרשומה. להמשיך?"))return;resetSelection();live.textContent="הבחירה המקומית שוחררה. רשומות השרת אינן נמחקות.";void refresh();});
 const refreshButton=button("רענון מצב הקליטה",()=>void refresh());
 const actions=el("div");actions.className="capture-actions";actions.append(save,discard);
 root.replaceChildren(title,scope,label,picker,drop,selected,actions,note,live,el("h3","נכנס פרטי"),refreshButton,list);
 function sync(){picker.disabled=operation||!!pending?.started;save.disabled=operation||!pending;discard.disabled=operation||!pending;refreshButton.disabled=operation;save.textContent=pending?.started?"בדיקה והמשך קליטה":"שמירה בפאלמה";root.setAttribute("aria-busy",String(operation));}
 function resetSelection(){pending=null;picker.value="";selected.textContent="לא נבחר קובץ";sync();}
 function selectFile(file){
  if(!valid()||operation||pending?.started)return;
  resetSelection();
  if(!file)return;
  if(!MIME.has(file.type)||!Number.isSafeInteger(file.size)||file.size<1||file.size>MAX||file.name.trim().length<1||file.name.length>240||/[\u0000-\u001f\u007f/\\]/u.test(file.name)){
   live.textContent="הקובץ אינו עומד בדרישות הסוג, השם או הגודל.";return;
  }
  pending={file,request:crypto.randomUUID(),started:false};
  selected.replaceChildren(el("bdi",file.name),document.createTextNode(" · "+Math.ceil(file.size/1024)+" KiB"));
  live.textContent="הקובץ נבחר; טרם נשמר.";sync();
 }
 picker.addEventListener("change",()=>selectFile(picker.files?.[0]));
 for(const event of ["dragenter","dragover"])drop.addEventListener(event,e=>{e.preventDefault();if(valid()&&!operation&&!pending?.started)drop.dataset.over="true";});
 drop.addEventListener("dragleave",()=>delete drop.dataset.over);
 drop.addEventListener("drop",e=>{e.preventDefault();delete drop.dataset.over;if(!valid()||operation||pending?.started)return;const f=e.dataTransfer?.files;if(f?.length!==1){live.textContent="בחר קובץ אחד בכל פעולה.";return;}selectFile(f[0]);});
 async function capture(){
  if(!valid()||operation||!pending)return;
  const p=pending;operation=true;const retry=p.started;p.started=true;sync();live.textContent="מכין קליטה";
  try{
   let r=await call("/api/prepare-inbox",{request:p.request,label:p.file.name,mime:p.file.type,bytes:p.file.size});
   if(!valid())return;if(!same(r,workspace,p.request))throw Error("unexpected receipt");
   if(r.state==="awaiting_upload"){
    if(retry){
     try{r=await call("/api/finish-inbox",{request:p.request});}catch{if(!valid())return;}
     if(!valid())return;if(!same(r,workspace,p.request))throw Error("unexpected receipt");
    }
    if(r.state==="awaiting_upload"){
     live.textContent="מעביר קובץ";
     // Only retry the identical File instance and request. Storage forbids overwrite.
     try{await fetch("/api/upload-inbox",{method:"POST",headers:{"Content-Type":p.file.type,"X-Palma-Workspace":workspace,"X-Palma-Request":p.request},body:p.file,cache:"no-store",credentials:"same-origin",redirect:"error",signal:ctrl.signal});}catch{if(!valid())return;}
     if(!valid())return;
     // A failed/lost upload response is not proof that bytes were not stored.
     r=await call("/api/finish-inbox",{request:p.request});
    }
   }
   if(!valid())return;if(!same(r,workspace,p.request))throw Error("unexpected receipt");
   live.textContent=state(r);
   if(r.state==="received_quarantined"||r.state==="expired"){resetSelection();motionEnter(live,"result");}
   await refresh();
  }catch{if(valid())live.textContent="לא ניתן לאמת את הקליטה. אפשר לבדוק ולהמשיך עם אותו קובץ באותו מסך.";}
  finally{operation=false;if(valid())sync();}
 }
 function renderItem(row){
  const item=el("section");item.className="capture-item";item.dataset.request=row.request;
  const name=el("p");name.className="capture-name";name.append(el("bdi",row.label));
  const receipt=el("p",state(row));receipt.className="capture-note";
  item.append(name,receipt);
  const result=el("p");result.setAttribute("role","status");item.append(result);
  let localBusy=false,lockedTarget=null;
  const check=button("בדיקת תיוק",async()=>{if(!valid()||localBusy)return;localBusy=true;check.disabled=true;
   try{const r=await call("/api/get-inbox-filing",{request:row.request});if(!valid()||!item.isConnected)return;if(!same(r,workspace,row.request))throw Error();result.textContent=state(r)+" · גרסה "+r.number;lockedTarget=r.document;target.value=r.document;target.disabled=true;fileButton.disabled=true;}
   catch{if(valid()&&item.isConnected)result.textContent="לא ניתן לאמת תיוק קיים. ייתכן שלא נוצר או שאינו נגיש.";}
   finally{localBusy=false;if(valid()&&item.isConnected)check.disabled=false;}
  });
  const target=el("select");target.setAttribute("aria-label","מסמך יעד עבור "+row.label);target.append(el("option","בחירת מסמך יעד"));target.firstChild.value="";
  for(const d of documents){const o=el("option",d.title);o.value=d.id;target.append(o);}
  const fileButton=button("אישור תיוק כגרסה חדשה",async()=>{
   if(!valid()||localBusy||!target.value||!documents.some(d=>d.id===target.value)||lockedTarget)return;
   const doc=target.value;lockedTarget=doc;localBusy=true;target.disabled=true;fileButton.disabled=true;check.disabled=true;
   try{const r=await call("/api/prepare-inbox-filing",{request:row.request,document:doc,confirmed:true});if(!valid()||!item.isConnected)return;if(!same(r,workspace,row.request)||r.document!==doc)throw Error();result.textContent=state(r)+" · גרסה "+r.number;motionEnter(result,"result");}
   catch{if(valid()&&item.isConnected){result.textContent="התיוק לא אומת. בדוק סטטוס לפני ניסיון נוסף.";lockedTarget=null;target.disabled=false;fileButton.disabled=!target.value;}}
   finally{localBusy=false;if(valid()&&item.isConnected)check.disabled=false;}
  });
  fileButton.disabled=true;target.addEventListener("change",()=>fileButton.disabled=!target.value||localBusy||!!lockedTarget);
  if(row.state==="received_quarantined"){
   item.append(target,fileButton,check);
   if(!documents.length)item.append(el("p","אין מסמך יעד זמין. ניתן ליצור רשומת מסמך בתיק ולרענן."));
  }else if(row.state==="awaiting_upload"){
   item.append(button("בדיקת קבלה בשרת",async()=>{
    if(!valid()||localBusy)return;localBusy=true;
    try{await call("/api/finish-inbox",{request:row.request});if(valid())await refresh();}
    catch{if(valid()&&item.isConnected)result.textContent="לא ניתן לאמת קבלה. קובץ שאינו זמין במסך זה לא יועלה מחדש אוטומטית.";}
    finally{localBusy=false;}
   }));
  }
  return item;
 }
 async function refresh(){
  if(!valid())return;const n=++refreshNo;list.setAttribute("aria-busy","true");
  try{
   const rows=await call("/api/list-inbox");
   if(!valid()||n!==refreshNo)return;
   if(!Array.isArray(rows)||rows.some(r=>!same(r,workspace,r.request)||!ID.test(r.request)))throw Error("unexpected list");
   list.replaceChildren(...rows.map(renderItem));if(!rows.length)list.append(el("p","אין פריטי קליטה במרחב זה."));
  }catch{if(valid()&&n===refreshNo)list.replaceChildren(el("p","לא ניתן לטעון פריטי קליטה. אפשר לרענן."));}
  finally{if(valid()&&n===refreshNo)list.removeAttribute("aria-busy");}
 }
 sync();void refresh();
 return ()=>{alive=false;ctrl.abort();pending=null;cancelMotion(root);root.replaceChildren();root.removeAttribute("aria-busy");};
}
