// Local synthetic preview. Server remains authoritative for every scope and command.
export function mountMatterCommercial(host,{workspace,matter,api,current}){
 const doc=host.ownerDocument,el=(tag,t)=>{const n=doc.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
 const root=el("details"),status=el("p"),body=el("div");root.className="palma-disclosure matter-commercial";
 root.append(el("summary","צדדים והסכמי שכר טרחה"),status,body);status.setAttribute("role","status");host.replaceChildren(root);
 let epoch=0,controller=null,disposed=false,busy=false,pending=null,uncertain=false;
 let parties=[],directory=[],entities=[],entity=null,terms=[],agreements=[],receipts=[],canLink=false;
 const labels={client:"לקוח",payer:"משלם","service-recipient":"מקבל שירות",beneficiary:"מוטב","opposing-party":"צד שכנגד",other:"אחר"};
 const scope={workspace,matter},valid=()=>!disposed&&current()&&root.isConnected&&root.open&&!doc.hidden;
 const tell=t=>status.textContent=t;
 const btn=(t,fn)=>{const b=el("button",t);b.type="button";b.addEventListener("click",()=>{if(valid()&&!busy)fn();});return b;};
 function field(parent,label,type="text",value=""){const l=el("label",label),i=el("input");i.type=type;i.value=value;i.autocomplete="off";l.append(i);parent.append(l);return i;}
 function select(parent,label,options,value=""){const l=el("label",label),s=el("select");for(const [v,t] of options){const o=el("option",t);o.value=v;s.append(o);}s.value=value;l.append(s);parent.append(l);return s;}
 function clear(){parties=[];directory=[];entities=[];terms=[];agreements=[];receipts=[];entity=null;canLink=false;body.replaceChildren();}
 function stop(){epoch++;controller?.abort();controller=null;if(pending)uncertain=true;pending=null;busy=false;clear();}
 function lock(v){busy=v;for(const x of body.querySelectorAll("button,input,select"))x.disabled=v;}
 function check(e){if(!valid()||epoch!==e)throw Error("stale");}
 async function read(path,p,e){const result=await api(path,p,controller.signal);check(e);return result;}
 async function pages(path,p,e,key="id",cursor="after"){
  const all=[];let after=null;
  for(let i=0;i<5;i++){
   const rows=await read(path,{...p,[cursor]:after},e);if(!Array.isArray(rows)||rows.length>50)throw Error("invalid page");
   all.push(...rows);if(rows.length<50)return all;
   const next=rows.at(-1)?.[key];if(next==null||next===after)throw Error("invalid cursor");after=next;
  }
  throw Error("page limit");
 }
 function fail(e){if(valid()&&e===epoch){stop();tell("הטעינה או ההרשאה לא אומתו. הנתונים הוסרו; ניתן לנסות מחדש.");body.append(btn("טעינה מחדש",()=>void start()));}}
 async function start(preferred=null){
  stop();if(!valid())return;controller=new AbortController();const e=epoch;busy=true;tell("טוען צדדים והרשאות");
  try{
   const [p,d,en,permissions]=await Promise.all([pages("/api/matter-party-list",scope,e),pages("/api/party-list",{workspace},e),pages("/api/finance-entities",{workspace},e),read("/api/matter-party-capabilities",scope,e)]);
   check(e);if(typeof permissions?.can_link!=="boolean")throw Error("capability");parties=p;directory=d;entities=en;canLink=permissions.can_link;
   check(e);entity=entities.find(x=>x.id===preferred)??null;
   if(entity&&parties.some(p=>p.roles.includes('client')))await loadCommercial(e);else entity=null;
   check(e);busy=false;draw();tell(uncertain?"תוצאת שמירה קודמת אינה ודאית. בדוק את הרשומות ואישורי הפעולה לפני המשך.":"נתוני בדיקה בלבד. אין אישור הסכם או חיוב.");
  }catch{fail(e);}
 }
 async function loadCommercial(e){
  const s={...scope,entity:entity.id};
  [terms,agreements,receipts]=await Promise.all([pages("/api/finance-terms",{workspace,entity:entity.id},e),pages("/api/finance-agreement-list",s,e),read("/api/finance-agreement-receipts",s,e)]);
  if(!Array.isArray(receipts)||receipts.length>50)throw Error("invalid receipts");
 }
 async function choose(id){
  // Remove old entity data immediately, then recheck permissions and fetch anew.
  if(id){await start(id);if(valid()&&entity?.id===id)body.querySelector('select[aria-label="ישות מנפיקה"]')?.focus({preventScroll:true});return;}
  entity=null;terms=[];agreements=[];receipts=[];draw();
 }
 function partyForm(parent,mode){
  const form=el("form");form.className="finance-terms-form";parent.append(form);
  const role=select(form,"תפקיד בתיק",Object.entries(labels),"client");
  let name,kind,party;
  if(mode==="create"){name=field(form,"שם צד חדש");name.required=true;name.maxLength=160;kind=select(form,"סוג צד",[["unspecified","טרם סווג"],["individual","אדם"],["organization","ארגון"]],"unspecified");}
  else{party=select(form,"צד קיים",[["","בחירת צד"],...directory.filter(x=>x.can_link).map(x=>[x.id,x.display_name])]);party.required=true;}
  const save=el("button",mode==="create"?"יצירה ושיוך לתיק":"שיוך לתיק");save.type="submit";form.append(save);
  form.addEventListener("submit",ev=>{ev.preventDefault();if(!valid()||busy||uncertain||!canLink)return;
   if(mode==="create"&&!name.value.trim()||mode==="link"&&!party.value)return;
   void commit("/api/party-command",{workspace,matter,operation:crypto.randomUUID(),action:mode,party:party?.value??null,name:name?.value.trim()??null,kind:kind?.value??null,role:role.value,title:null});
  });
 }
 function draw(){
  body.replaceChildren();
  const partySection=el("section");partySection.append(el("h4","צדדים בתיק"));
  if(!parties.length)partySection.append(el("p","אין צדדים משויכים."));
  for(const p of parties){const row=el("div");row.className="finance-terms-row";row.append(el("strong",p.display_name),el("p",p.roles.map(r=>labels[r]??r).join(" · ")));partySection.append(row);}
  if(!uncertain&&canLink){
   for(const [mode,title] of [["create","יצירת צד חדש"],["link","שיוך צד קיים"]]){
    const d=el("details");d.append(el("summary",title));partyForm(d,mode);partySection.append(d);
   }
  }
  body.append(partySection);
  const commercial=el("section");commercial.append(el("h4","הסכמי שכר טרחה"),el("p","טיוטות בלבד. אין חתימה, תחולה או חיוב."));
  body.append(commercial);
  if(!parties.some(p=>p.roles.includes("client"))){commercial.append(el("p","יש לשייך לקוח לתיק לפני יצירת הסכם."));if(uncertain)commercial.append(btn("בדקתי את הרשומות",()=>{uncertain=false;draw();}));return;}
  const s=select(commercial,"ישות מנפיקה",[["","בחירת ישות"],...entities.map(x=>[x.id,x.label+" · "+(x.permission==="edit"?"עריכה":"קריאה")])],entity?.id??"");
  s.setAttribute("aria-label","ישות מנפיקה");s.addEventListener("change",()=>{if(valid()&&!busy)void choose(s.value);});
  if(uncertain){commercial.append(el("p","אין ליצור טיוטה נוספת לפני בדיקת הפעולה הקודמת."),btn("בדקתי את הרשומות",()=>{uncertain=false;draw();tell("ניתן להמשיך בעריכת טיוטות.");}));}
  if(!entity)return;
  if(entity.permission==="edit"&&!uncertain)commercial.append(btn("טיוטת הסכם חדשה",()=>edit(editor,null)));
  if(!agreements.length)commercial.append(el("p","אין טיוטות הסכם בישות זו."));
  const editor=el("div"),history=el("div");
  for(const a of agreements){
   const row=el("div");row.className="finance-terms-row";const title=terms.find(t=>t.id===a.template_id)?.title??"הסכם";
   row.append(el("strong",title),el("p","גרסה "+a.version+" · "+a.effective_from+" · טיוטה"),btn("גרסאות הסכם "+title,()=>void showHistory(a,history,editor)));commercial.append(row);
  }
  const recovery=el("details");recovery.append(el("summary","אישורי שמירה אחרונים"),el("p","מוצגות עד 50 פעולות שמירה אישיות שהושלמו. היעדר אישור אינו הוכחה שהפעולה נכשלה."));
  for(const r of receipts)recovery.append(el("p","גרסה "+r.response?.version+" · "+r.created_at+" · "+r.operation_id));
  if(!receipts.length)recovery.append(el("p","אין אישורי שמירה זמינים."));
  commercial.append(recovery,history,editor);
 }
 async function showHistory(a,target,editor){
  const e=epoch;lock(true);target.replaceChildren();editor.replaceChildren();tell("טוען גרסאות וצדדים");
  try{
   const s={...scope,entity:entity.id,agreement:a.id};
   const rows=await read("/api/finance-agreement-history",{...s,before:null},e);if(!Array.isArray(rows)||rows.length>50)throw Error("history");
   const rendered=el("div");
   for(const v of rows){
    const b=await read("/api/finance-agreement-parties",{...s,version:v.version},e);
    if(!Array.isArray(b?.parties)||!["explicit-draft","unbound-legacy-draft"].includes(b.binding)||b.postable!==false)throw Error("binding");
    const d=el("details");d.append(el("summary","גרסה "+v.version+" · "+v.effective_from),el("p",b.binding==="explicit-draft"?"שיוך מפורש":"טיוטה ישנה ללא שיוך מפורש"),el("p","גרסת תבנית "+v.template_version+" · גרסת מחירון "+(v.rate_version??"לא נבחר")));
    for(const p of b.parties)d.append(el("p",(labels[p.role]??p.role)+" · "+p.name));
    if(v.version===a.version&&entity.permission==="edit"&&!uncertain)d.append(btn("יצירת גרסת הסכם חדשה",()=>edit(editor,{...v,id:a.id,parties:b.parties})));
    rendered.append(d);
   }
   if(rows.length===50)rendered.append(el("p","מוצגות עד 50 גרסאות אחרונות. עיון בגרסאות קודמות יותר טרם נתמך בממשק זה."));target.append(rendered);lock(false);tell("הגרסאות הקודמות אינן משתנות.");
  }catch{fail(e);}
 }
 function edit(target,v){
  if(uncertain||entity?.permission!=="edit")return;
  target.replaceChildren();const form=el("form");form.className="finance-terms-form";target.append(el("h4",v?"גרסת הסכם חדשה":"טיוטת הסכם חדשה"),form);
  const chosen=[];
  for(const role of ["client","payer","service-recipient"]){
   const group=el("fieldset");group.append(el("legend",labels[role]));form.append(group);
   const available=parties.filter(p=>p.roles.includes(role));
   if(!available.length)group.append(el("p","אין צד בתפקיד זה. יש לשייך צד לתיק תחילה."));
   for(const p of available){const l=el("label"),i=el("input");i.type="checkbox";i.checked=!!v?.parties?.some(b=>b.party===p.id&&b.role===role);l.append(i,doc.createTextNode(p.display_name));group.append(l);chosen.push({input:i,party:p.id,role});}
  }
  function options(kind,pinned,version){
   const result=terms.filter(t=>t.kind===kind).map(t=>[t.id+":"+t.version,t.title+" · גרסה "+t.version]);
   const key=pinned?pinned+":"+version:"";
   if(key&&!result.some(x=>x[0]===key))result.unshift([key,"גרסה קודמת משויכת · "+version]);
   return [["","בחירה"],...result];
  }
  const tpl=select(form,"תבנית שכר טרחה",options("fee-template",v?.template_id,v?.template_version),v?v.template_id+":"+v.template_version:"");
  const rate=select(form,"מחירון (נדרש לרכיב שעתי)",options("rate-card",v?.rate_id,v?.rate_version),v?.rate_id?v.rate_id+":"+v.rate_version:"");
  tpl.required=true;const from=field(form,"תחולה מוצעת","date",v?.effective_from??""),until=field(form,"סיום מוצע (לא כולל)","date",v?.effective_until??"");from.required=true;
  const save=el("button","שמירת טיוטת הסכם");save.type="submit";save.className="primary";form.append(save,btn("ביטול עריכה",()=>target.replaceChildren()));
  form.addEventListener("submit",ev=>{ev.preventDefault();if(!valid()||busy||uncertain)return;
   const bindings=chosen.filter(x=>x.input.checked).map(({party,role})=>({party,role}));
   if(bindings.length>32||!bindings.some(x=>x.role==="client")||!bindings.some(x=>x.role==="payer")||!tpl.value||!from.value||until.value&&until.value<=from.value){tell("בחר לקוח, משלם ותבנית, ובדוק תאריכים.");return;}
   const [template,templateVersion]=tpl.value.split(":"),[r,rv]=rate.value.split(":");
   void commit("/api/finance-agreement-save-bound",{...scope,entity:entity.id,agreement:v?.id??null,operation:crypto.randomUUID(),expected:v?.version??0,template,templateVersion:Number(templateVersion),rate:r||null,rateVersion:r?Number(rv):null,from:from.value,until:until.value||null,parties:bindings});
  });
 }
 async function commit(path,p){
  if(!valid()||busy)return;pending={path,p};lock(true);const e=epoch,selected=p.entity??entity?.id;tell("שומר טיוטה");
  try{
   const r=await api(path,p);check(e);
   if(r?.status==="conflict"){pending=null;busy=false;await start(selected);if(valid())tell("הגרסה השתנתה; בחר את הגרסה העדכנית.");return;}
   if(r?.status!=="saved"||(path.includes("agreement")&&(r.postable!==false||r.state!=="draft"||r.partyBinding!=="explicit-draft")))throw Error("unexpected");
   pending=null;uncertain=false;busy=false;await start(selected);if(valid()&&epoch===e+1)tell("נשמר. לא הופק מסמך או חיוב.");
  }catch{
   if(!valid()||e!==epoch)return;busy=false;uncertain=true;clear();tell("תוצאת השמירה לא אומתה. ניתן לבדוק שוב את אותה בקשה או לעיין ברשומות.");
   body.append(btn("בדיקת אותה שמירה מחדש",()=>{if(pending)void commit(pending.path,pending.p);}),btn("בדיקת הרשומות",()=>{const id=pending?.p.entity??selected;pending=null;void start(id);}));
  }
 }
 root.addEventListener("toggle",()=>{if(root.open)void start();else stop();});
 function visibility(){if(doc.hidden){stop();root.open=false;}}
 doc.addEventListener("visibilitychange",visibility);
 return ()=>{disposed=true;stop();doc.removeEventListener("visibilitychange",visibility);host.replaceChildren();};
}
