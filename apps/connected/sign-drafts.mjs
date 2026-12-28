import {createDraftSession} from "./sign-draft-session.mjs";
import {createField,moveField,TYPES,issues,UNIT} from "/packages/design-system/sign-layout.mjs";
const LABELS={signature:"חתימה",initials:"ראשי תיבות",text:"טקסט",date:"תאריך",checkbox:"תיבת סימון"};
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
export function mountSignDrafts(host,{workspace,matter,version,actor,api,current}){
 const doc=host.ownerDocument,win=doc.defaultView,scope={workspace,matter,version},session=createDraftSession(scope,()=>win.crypto.randomUUID()),abort=new AbortController();
 const el=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const btn=(text,fn)=>{const b=el("button",text);b.type="button";b.addEventListener("click",fn);return b;};
 const root=el("section"),body=el("div"),notice=el("p"),status=el("p");notice.setAttribute("role","status");status.setAttribute("role","status");body.hidden=true;root.className="palma-sign-drafts";
 let busy=false,disposed=false,selected=null,page=1,people=[],cursor=null,rows=[],preview=null,pageCount=null,zoom=100;
 const valid=()=>!disposed&&current()&&root.isConnected&&!abort.signal.aborted;
 const call=(path,p)=>api("/api/"+path,{...p},abort.signal);
 const tell=t=>{if(valid())status.textContent=t;};
 function clearPreview(){if(preview?.url)win.URL.revokeObjectURL(preview.url);preview=null;zoom=100;}
 function setPage(next){if(next!==page){clearPreview();page=next;selected=null;}}
 async function loadPreview(){
  clearPreview();const requested=page;
  const r=await call("sign-preview-read",{...scope,page:requested});
  if(!valid()||requested!==page)return;
  if(r?.workspace!==workspace||r.matter!==matter||r.version!==version||r.page!==requested||r.signable!==false)throw Error("Preview scope");
  if(r.status==="unavailable"){tell("תמונת העמוד עדיין לא זמינה. אפשר להמשיך בעריכה משוערת.");return;}
  const m=r.metadata,a=m?.raster;
  if(r.status!=="ready"||m?.schema!=="palma.pdf.preview.v1"||m.signable!==false||m.renderedPage!==requested
   ||m.coordinateSpace!=="display-crop-top-left-normalized"||!Number.isSafeInteger(m.pageCount)||m.pageCount<requested||m.pageCount>20
   ||!Array.isArray(m.pages)||m.pages.length!==m.pageCount||a?.mime!=="image/png"
   ||!Number.isSafeInteger(a.width)||a.width<1||a.width>1600||!Number.isSafeInteger(a.height)||a.height<1||a.height>1600
   ||typeof r.png!=="string"||r.png.length>11184812||!/^[a-f0-9]{64}$/.test(a.sha256))throw Error("Preview metadata");
  const raw=Uint8Array.from(win.atob(r.png),c=>c.charCodeAt(0));
  if(raw.length<33||raw.length>8388608||raw.length!==a.bytes)throw Error("Preview bytes");
  const hash=Array.from(new Uint8Array(await win.crypto.subtle.digest("SHA-256",raw)),x=>x.toString(16).padStart(2,"0")).join("");
  if(!valid()||requested!==page)return;
  if(hash!==a.sha256)throw Error("Preview digest");
  const url=win.URL.createObjectURL(new win.Blob([raw],{type:"image/png"}));
  try{
   const img=new win.Image();img.src=url;await img.decode();
   if(!valid()||requested!==page){win.URL.revokeObjectURL(url);return;}
   if(img.naturalWidth!==a.width||img.naturalHeight!==a.height)throw Error("Preview dimensions");
   preview={url,width:a.width,height:a.height,page:requested};pageCount=m.pageCount;
   tell("תמונת העמוד אומתה. המיקום עדיין אינו מאושר להטבעת חתימה.");
  }catch(error){win.URL.revokeObjectURL(url);throw error;}
 }
 const guard=e=>{if(session.view().dirty||session.view().uncertain){e.preventDefault();e.returnValue="";}};
 win.addEventListener("beforeunload",guard);
 function allowedLeave(){const s=session.view();if(s.uncertain){tell("אישור השמירה טרם אומת. נסה שוב את אותה פעולה לפני סגירה.");return false;}return !s.dirty||win.confirm("למחוק את העריכות שלא נשמרו?");}
 async function run(fn){if(!valid()||busy)return;busy=true;render();try{await fn();}catch{if(valid())tell(session.view().uncertain?"תוצאת השמירה אינה ידועה. אפשר לנסות שוב את אותה פעולה, ללא יצירת טיוטה נוספת.":"הבקשה לא אומתה. בדוק הרשאה וגרסת מקור.");}finally{busy=false;if(valid())render();}}
 async function catalog(after=null){
  const r=await call("sign-draft-list",{...scope,after});if(!valid())return;
  if(!Array.isArray(r?.items)||r.items.length>50||r.items.some(x=>!UUID.test(x.id)||x.source_version_id!==version||x.signable!==false||!Number.isSafeInteger(x.revision))||!(r.next===null||UUID.test(r.next)))throw Error("Catalog");
  rows=after?[...rows,...r.items]:r.items;cursor=r.next;
 }
 async function directory(){const r=await call("matter-people-page",{workspace,matter,after:null});if(!valid())return;
  if(r?.workspace!==workspace||r.matter!==matter||!Array.isArray(r.items)||r.items.length>50)throw Error("Directory");
  people=r.items.filter(x=>UUID.test(x.user_id)).map(x=>({id:x.user_id,label:x.email||"משתתף בתיק"}));
 }
 function newDraft(){session.start({recipients:[{id:win.crypto.randomUUID(),principalId:actor,stage:1,profile:"electronic_intent"}],fields:[]});clearPreview();pageCount=null;page=1;selected=null;tell("טיוטה חדשה, טרם נשמרה.");}
 function fieldUpdate(fn){const s=session.view();if(busy||s.uncertain||!s.layout)return;const i=s.layout.fields.findIndex(f=>f.id===selected);if(i<0)return;s.layout.fields[i]=fn(s.layout.fields[i]);session.edit(s.layout);render();}
 function chooseField(f){setPage(f.page);selected=f.id;render();body.querySelector("[data-field-id='"+f.id+"']")?.focus();}
 const option=(value,text)=>{const o=el("option",text);o.value=String(value);return o;};
 function label(name,input){const l=el("label");l.append(el("span",name),input);return l;}
 const open=btn("טיוטות חתימה",()=>{if(busy||!valid())return;if(!body.hidden){if(!allowedLeave())return;session.discard();clearPreview();pageCount=null;body.hidden=true;body.replaceChildren();status.textContent="";return;}
  body.hidden=false;void run(async()=>{await catalog();await directory();});});
 function render(){
  if(!valid()||body.hidden)return;const s=session.view();const disabled=busy||s.uncertain;
  const old=doc.activeElement?.dataset?.focusKey;
  body.replaceChildren(el("h4","הכנת טיוטת חתימה"),el("p","מקור: גרסה "+version.slice(0,8)+" · PDF בלבד. תצוגת עמוד מאומתת לפי דרישה, אם זמינה. אין חתימה או שליחה."));
  const controls=el("div");controls.className="sign-connected-actions";
  const addDraft=btn("טיוטה חדשה",()=>{if(allowedLeave()){session.discard();newDraft();render();}});addDraft.disabled=disabled;controls.append(addDraft);
  const refresh=btn("רענון רשימת טיוטות",()=>void run(()=>catalog()));refresh.disabled=disabled;controls.append(refresh);body.append(controls);
  for(const r of rows){const b=btn("טיוטה "+r.id.slice(0,8)+" · גרסה "+r.revision,()=>{if(!allowedLeave())return;session.discard();clearPreview();pageCount=null;selected=null;page=1;void run(async()=>{const q=await call("sign-draft-read",{workspace,matter,draft:r.id,revision:null});if(valid()){session.load(q);tell("טיוטה נטענה.");}});});b.disabled=disabled;body.append(b);}
  if(cursor){const more=btn("טיוטות נוספות",()=>void run(()=>catalog(cursor)));more.disabled=disabled;body.append(more);}
  if(!s.layout)return;
  body.append(el("p",s.draft?"גרסה "+s.revision:"טרם נשמרה"),el("p",s.uncertain?"שמירה לא אומתה":s.conflict?"התנגשות גרסאות":s.dirty?"שינויים שלא נשמרו":"אין שינויים שלא נשמרו"));
  const editor=el("fieldset");editor.disabled=disabled;editor.className="sign-connected-editor";editor.append(el("legend","שדות וחותמים"));
  for(const r of s.layout.recipients){const stage=el("select");for(let n=1;n<=s.layout.recipients.length;n++)stage.append(option(n,n));stage.value=String(r.stage);stage.dataset.focusKey="stage-"+r.id;
   stage.addEventListener("change",()=>{const v=session.view().layout;v.recipients.find(x=>x.id===r.id).stage=Number(stage.value);session.edit(v);render();});
   editor.append(label((people.find(p=>p.id===r.principalId)?.label??(r.principalId===actor?"אני":"משתתף קיים"))+" · שלב חתימה",stage));
  }
  const candidates=people.filter(p=>!s.layout.recipients.some(r=>r.principalId===p.id));
  if(candidates.length&&s.layout.recipients.length<50){const person=el("select");person.append(...candidates.map(p=>option(p.id,p.label)));
   const addPerson=btn("הוספת חותם פנימי",()=>{const v=session.view().layout;v.recipients.push({id:win.crypto.randomUUID(),principalId:person.value,stage:1,profile:"electronic_intent"});session.edit(v);render();});editor.append(label("משתתף בתיק",person),addPerson);}
  const recipient=el("select");recipient.append(...s.layout.recipients.map((r,i)=>option(r.id,"חותם "+(i+1))));
  const type=el("select");type.append(...TYPES.map(t=>option(t,LABELS[t])));
  const pg=el("input");pg.type="number";pg.min="1";pg.max="10000";pg.step="1";pg.value=String(page);pg.dataset.focusKey="page";pg.addEventListener("change",()=>{if(pg.checkValidity()&&pg.value&&Number.isSafeInteger(+pg.value)){setPage(+pg.value);render();}});
  editor.append(label(pageCount===null?"עמוד משוער":"עמוד · "+pageCount+" עמודים במקור",pg),label("שיוך לחותם",recipient),label("סוג שדה",type));
  const viewerActions=el("div");viewerActions.className="sign-connected-actions";
  const previous=btn("עמוד קודם",()=>{setPage(page-1);render();});previous.disabled=page<=1;
  const next=btn("עמוד הבא",()=>{setPage(page+1);render();});next.disabled=page>=(pageCount??10000);
  const load=btn(preview?"טעינה מחדש של העמוד":"טעינת תמונת העמוד",()=>void run(loadPreview));load.disabled=page>20||(pageCount!==null&&page>pageCount);
  viewerActions.append(previous,next,load);
  if(preview){const smaller=btn("הקטנה",()=>{zoom=Math.max(100,zoom-50);render();}),larger=btn("הגדלה",()=>{zoom=Math.min(200,zoom+50);render();});smaller.disabled=zoom===100;larger.disabled=zoom===200;viewerActions.append(smaller,el("output",zoom+"%"),larger);}
  editor.append(viewerActions,el("p",preview?"תצוגת PNG מאומתת · מיקום להצבת שדות בלבד":"תרשים משוער · טרם נטענה תמונת מקור"));

  const add=btn("הוספת שדה",()=>{const v=session.view().layout;if(v.fields.length>=500)return;const f=createField({id:win.crypto.randomUUID(),recipientId:recipient.value,page,type:type.value},v.recipients,10000);v.fields.push(f);session.edit(v);selected=f.id;render();});add.disabled=s.layout.fields.length>=500;editor.append(add);
  const width=preview?.width??600,height=preview?.height??848;
  const svg=doc.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 "+width+" "+height);svg.setAttribute("role","img");svg.setAttribute("aria-label",preview?"תמונת העמוד עם שדות טיוטה":"תרשים מיקום משוער, לא תצוגת PDF");svg.classList.add("sign-connected-paper");
  const make=(tag,attrs)=>{const x=doc.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);return x;};
  svg.append(make("rect",{x:0,y:0,width,height,fill:"#fff"}));
  if(preview)svg.append(make("image",{x:0,y:0,width,height,href:preview.url}));
  for(const [i,f] of s.layout.fields.entries()){if(f.page!==page)continue;
   svg.append(make("rect",{x:f.x*width/UNIT,y:f.y*height/UNIT,width:f.width*width/UNIT,height:f.height*height/UNIT,fill:"#e1eee7","fill-opacity":preview?.url?0.72:1,stroke:"#176b58","stroke-width":f.id===selected?4:2,"vector-effect":"non-scaling-stroke"}));const n=make("text",{x:(f.x+f.width/2)*width/UNIT,y:(f.y+f.height/2)*height/UNIT,fill:"#182321","font-size":width*.03,"text-anchor":"middle","dominant-baseline":"central"});n.textContent=String(i+1);svg.append(n);
  }const viewport=el("div");viewport.className="sign-connected-viewport";viewport.dataset.zoom=String(zoom);viewport.append(svg);editor.append(viewport);
  for(const [i,f] of s.layout.fields.entries()){const b=btn((i+1)+". "+LABELS[f.type]+" · עמוד "+f.page,()=>chooseField(f));b.dataset.fieldId=f.id;b.dataset.focusKey="field-"+f.id;b.setAttribute("aria-pressed",String(selected===f.id));editor.append(b);}
  const f=s.layout.fields.find(x=>x.id===selected);
  if(f){const box=el("div");box.className="sign-connected-actions";
   for(const [name,dx,dy] of [["שמאלה",-10000,0],["ימינה",10000,0],["למעלה",0,-10000],["למטה",0,10000]]){const b=btn(name,()=>fieldUpdate(x=>moveField(x,x.x+dx,x.y+dy)));b.dataset.focusKey="move-"+name;box.append(b);}
   const pos=el("output","X "+(f.x/10000).toFixed(1)+"% / Y "+(f.y/10000).toFixed(1)+"%");pos.dir="ltr";editor.append(pos,box);
   const required=el("input");required.type="checkbox";required.checked=f.required;required.addEventListener("change",()=>fieldUpdate(x=>({...x,required:required.checked})));editor.append(label("שדה חובה",required));
   editor.append(btn("הסרת שדה",()=>{const v=session.view().layout;v.fields=v.fields.filter(x=>x.id!==selected);session.edit(v);selected=null;render();}));
  }
  const findings=issues(s.layout);editor.append(el("p",findings.length?findings.map(x=>({missing:"חסרה חתימת חובה",order:"שלבים לא רציפים",overlap:"קיימת חפיפה"})[x]).join(" · "):"בדיקת פריסה מקומית בלבד, ללא אישור חתימה."));
  body.append(editor);
  const save=btn(s.uncertain?"נסה שוב את אותה שמירה":"שמירת טיוטה",()=>void run(async()=>{const request=session.request();const response=await call("sign-draft-save",request);if(!valid())return;session.accept(response);if(session.view().conflict){tell("הגרסה השתנתה בשרת. העריכה נשמרה בזיכרון בלבד; לא בוצעה דריסה.");return;}tell("טיוטה נשמרה בשרת המקומי. אין חתימה.");await catalog();}));save.className="primary";save.disabled=busy||s.conflict||(!s.dirty&&!s.uncertain);body.append(save);
  if(s.conflict){const reload=btn("ויתור על העריכה וטעינת הגרסה העדכנית",()=>{if(!allowedLeave())return;const id=s.draft;session.discard();void run(async()=>{if(id){const r=await call("sign-draft-read",{workspace,matter,draft:id,revision:null});if(valid())session.load(r);}});});reload.disabled=busy;body.append(reload);}
  if(old){[...body.querySelectorAll("[data-focus-key]")].find(x=>x.dataset.focusKey===old)?.focus({preventScroll:true});}
 }
 root.append(open,notice,body,status);host.replaceChildren(root);
 return Object.assign(()=>{disposed=true;abort.abort();clearPreview();session.close();win.removeEventListener("beforeunload",guard);host.replaceChildren();},{hasUnsaved:()=>session.view().dirty||session.view().uncertain});
}
