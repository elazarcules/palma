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
 async function exactTerm(key,kind,e){
  if(!key)return null;const [object,version]=key.split(":");
  const t=await read("/api/finance-term-version",{workspace,entity:entity.id,object,version:Number(version)},e);
  if(t?.id!==object||t.version!==Number(version)||t.kind!==kind||t.state!=="draft"||t.terms?.currency!=="ILS"||!Array.isArray(t.terms.items))throw Error("term");
  return t;
 }
 function showTerms(parent,t){
  if(!t)return;const d=el("section");d.append(el("h4",t.title+" · גרסה "+t.version),el("p","תחולה מוצעת: "+t.effective_from+(t.effective_until?" עד "+t.effective_until+" (לא כולל)":"")));
  const money=n=>(n/100).toLocaleString("he-IL",{minimumFractionDigits:2,maximumFractionDigits:2})+" ₪";
  const rounding={up:"כלפי מעלה",down:"כלפי מטה",nearest:"לקרוב"};
  const levels={default:"ברירת מחדל",role:"תפקיד",person:"משתמש",activity:"פעילות"};
  const list=el("ul");
  for(const r of t.terms.items){
   let line;
   if(t.kind==="rate-card")line=(levels[r.level]??r.level)+" · "+r.key+" · "+money(r.rate)+" לשעה · "+r.unit+" דקות · "+rounding[r.rounding];
   else if(r.kind==="hourly")line="שעתי · "+r.unit+" דקות · "+rounding[r.rounding];
   else if(r.kind==="fixed")line="קבוע · "+money(r.amount);
   else if(r.kind==="retainer")line="ריטיינר · "+money(r.amount)+" · "+r.includedMinutes+" דקות כלולות · "+money(r.overageRate)+" לשעת חריגה";
   else if(r.kind==="success")line="הצלחה · "+r.basisPoints/100+"% (הצעה בלבד)";
   else if(r.kind==="pro-bono")line="פרו-בונו · ללא שכר טרחה";
   else throw Error("unknown term");
   list.append(el("li",line));
  }
  d.append(list);parent.append(d);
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
 function showReview(target,review,request){
  if(review?.version!==request.version||review.postable!==false||typeof review.latest!=="boolean"||typeof review.canSubmit!=="boolean"||typeof review.canDecide!=="boolean"||typeof review.canSelfReview!=="boolean"||!Array.isArray(review.events))throw Error("review");
  const names={draft:"טיוטה","in-review":"ממתין לסקירה פנימית","changes-requested":"הוחזר לתיקון","internally-reviewed":"עבר סקירה פנימית","self-reviewed":"סקירה עצמית מתועדת"};
  if(!Object.hasOwn(names,review.state))throw Error("state");
  const section=el("section");section.setAttribute("aria-label","סקירה פנימית");
  section.append(el("h4","סקירה פנימית"),el("p",names[review.state]+(review.latest?"":" · גרסה קודמת")),el("p","סקירה פנימית אינה חתימת לקוח, אישור משפטי או הרשאה לחיוב."));
  for(const event of review.events){const actions={submit:"נשלח לסקירה",approve:"אושר פנימית",return:"הוחזר לתיקון","self-review":"בוצעה סקירה עצמית"};if(!Object.hasOwn(actions,event.action))throw Error("event");section.append(el("p",actions[event.action]+" · "+event.at));if(event.reason)section.append(el("p","סיבת תיקון: "+event.reason));}
  if(review.latest&&!uncertain){
   const send=(action,reason)=>void commit("/api/finance-review-command",{...request,operation:crypto.randomUUID(),action,...(reason?{reason}:{})});
   if(review.canSubmit)section.append(btn("שליחה לסקירה פנימית",()=>send("submit")));
   if(review.canSelfReview){
    const form=el("form"),checks=[];
    form.className="finance-terms-form";
    form.append(el("h4","סקירה עצמית במשרד יחיד"),el("p","הסקירה אינה אישור בלתי תלוי. יש לבדוק את הפרטים לפני תיעוד הסקירה."));
    for(const text of ["בדקתי את הצדדים והמשלם","בדקתי את התעריפים, תנאי התשלום והתחולה","בדקתי את התנאים ואת הצורך בבדיקה מקצועית נוספת"]){
     const l=el("label"),i=el("input");i.type="checkbox";i.required=true;l.append(i,doc.createTextNode(text));form.append(l);checks.push(i);
    }
    const submit=el("button","תיעוד סקירה עצמית");submit.type="submit";form.append(submit);section.append(form);
    form.addEventListener("submit",ev=>{ev.preventDefault();if(valid()&&!busy&&!uncertain&&form.isConnected&&checks.every(i=>i.checked))send("self-review");});
   }
   if(review.canDecide){
    section.append(btn("אישור פנימי בלבד",()=>send("approve")));
    const form=el("form"),label=el("label","סיבת החזרה לתיקון (נתוני בדיקה בלבד)"),input=el("input"),submit=el("button","החזרה לתיקון");
    input.maxLength=500;input.required=true;input.autocomplete="off";submit.type="submit";label.append(input);form.append(label,submit);section.append(form);
    form.addEventListener("submit",ev=>{ev.preventDefault();if(valid()&&!busy&&!uncertain&&form.isConnected&&input.value.trim())send("return",input.value.trim());});
   }
  }
  target.append(section);
 }
 function showSnapshot(target,snapshot,request){
  if(snapshot?.version!==request.version||snapshot.postable!==false||typeof snapshot.canCreate!=="boolean")throw Error("snapshot");
  const d=el("details");d.append(el("summary","עותק תנאים מסחריים קבוע"),el("p","עותק פנימי בלבד. אינו נוסח משפטי מלא, אינו חתום ואינו ניתן לחיוב."));
  if(snapshot.status==="missing"){
   d.append(el("p","טרם נשמר עותק לגרסה זו."));
   if(snapshot.canCreate&&!uncertain)d.append(btn("הכנת עותק תנאים קבוע",()=>void commit("/api/finance-snapshot-create",request)));
  }else if(snapshot.status==="saved"){
   const p=snapshot.payload;
   if(p?.schema!=="palma-commercial-snapshot-v1"||p.agreement!==request.agreement||p.version!==request.version||p.signed!==false||p.postable!==false||p.legal_text_complete!==false||!Array.isArray(p.parties)||!/^[a-f0-9]{64}$/.test(snapshot.digest))throw Error("snapshot payload");
   d.append(el("h4",p.entity.label),el("p","תיק: "+p.matter.title),el("p","תחולה מוצעת: "+p.effective_from+(p.effective_until?" עד "+p.effective_until+" (לא כולל)":"")));
   for(const party of p.parties)d.append(el("p",(labels[party.role]??party.role)+" · "+party.name));
   showTerms(d,p.template);showTerms(d,p.rate);
   d.append(el("p",p.review.state==="self-reviewed"?"סקירה עצמית מתועדת":"סקירה פנימית בלתי תלויה"),el("p","מועד הכנה: "+snapshot.created_at),el("p","טביעת SHA-256 של נתוני העותק: "+snapshot.digest));
  }else throw Error("snapshot status");
  target.append(d);
 }
 function showContract(target,request){
  const sections={identity:"זהות הצדדים וסמכות חתימה",scope:"מהות השירות וגבולותיו",fees:"שכר טרחה ותעריפים",payment:"מועדי ותנאי תשלום",expenses:"הוצאות בנפרד משכר טרחה",trust:"פיקדונות ונאמנות",tax:"מיסוי ומע״מ",changes:"שינויים בהתקשרות",termination:"סיום והתחשבנות",signature:"תנאי הסכמה וחתימה"};
  const d=el("details"),panel=el("div");d.append(el("summary","ניסוח טיוטת הסכם ללקוח"),el("p","טיוטה פנימית בלבד. נסח כל סעיף במפורש ובדוק התאמה לעותק המסחרי. אין לשלוח או להחתים מתוך מסך זה."),panel);target.append(d);
  let ticket=0;
  async function load(revision=null){
   const e=epoch,t=++ticket;panel.replaceChildren(el("p","טוען נוסח"));
   try{
    const r=await read("/api/finance-contract-read",{...request,revision},e);
    if(!d.isConnected||!d.open||t!==ticket)return;
    if(r?.version!==request.version||r.postable!==false||r.deliverable!==false||typeof r.canEdit!=="boolean"||!Number.isSafeInteger(r.latestRevision))throw Error("contract");
    panel.replaceChildren();
    if(r.status==="saved"){
     const p=r.payload;if(p?.schema!=="palma-contract-draft-v1"||p.label!=="unsigned-unreviewed-draft"||!Array.isArray(p.parties)||!p.clauses)throw Error("draft");
     panel.append(el("h4","נוסח "+r.revision+" · טיוטה לא מאושרת"),el("p","ישות: "+p.issuer));
     for(const party of p.parties)panel.append(el("p",(labels[party.role]??party.role)+" · "+party.name));
     for(const [k,label] of Object.entries(sections))panel.append(el("h4",label),el("p",p.clauses[k]));
     if(r.revision>1)panel.append(btn("נוסח קודם",()=>void load(r.revision-1)));
     if(r.revision<r.latestRevision)panel.append(btn("נוסח עדכני",()=>void load()));
    }else if(r.status!=="missing")throw Error("draft state");
    if(!r.canEdit||uncertain)return;
    const edit=btn(r.status==="saved"?"עריכת נוסח חדש":"ניסוח הסכם",()=>{
     edit.remove();const f=el("form");f.className="finance-terms-form";const inputs={};panel.append(f);
     f.append(el("p","כל סעיף נדרש. אם אינו חל, יש לציין זאת במפורש. עד 300 תווים לסעיף בסביבת הבדיקה."));
     for(const [k,label] of Object.entries(sections)){const l=el("label",label),i=el("input");i.required=true;i.maxLength=300;i.autocomplete="off";i.value=r.payload?.clauses?.[k]??"";l.append(i);f.append(l);inputs[k]=i;}
     const save=el("button","שמירת נוסח טיוטה");save.type="submit";f.append(save);
     f.addEventListener("submit",ev=>{ev.preventDefault();if(!valid()||busy||uncertain||!f.isConnected)return;const clauses=Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value.trim()]));if(Object.values(clauses).some(v=>!v)||new TextEncoder().encode(JSON.stringify(clauses)).length>6500){tell("יש להשלים את כל הסעיפים בגודל המותר.");return;}void commit("/api/finance-contract-save",{...request,expected:r.latestRevision,operation:crypto.randomUUID(),clauses});});
    });panel.append(edit);
   }catch{if(d.isConnected&&d.open&&t===ticket)fail(e);}
  }
  d.addEventListener("toggle",()=>{if(d.open&&valid())void load();else{ticket++;panel.replaceChildren();}});
 }
 async function showHistory(a,target,editor){
  const e=epoch;lock(true);target.replaceChildren();editor.replaceChildren();tell("טוען גרסאות וצדדים");
  try{
   const s={...scope,entity:entity.id,agreement:a.id};
   const rendered=el("div");target.append(rendered);
   async function appendPage(before=null){
    const rows=await read("/api/finance-agreement-history",{...s,before},e);if(!Array.isArray(rows)||rows.length>50)throw Error("history");
    for(const v of rows){
     const d=el("details"),detail=el("div");d.append(el("summary","גרסה "+v.version+" · "+v.effective_from),detail);rendered.append(d);
     let loaded=false,loading=false;
     d.addEventListener("toggle",async()=>{if(!d.open||loaded||loading||!valid()||epoch!==e||!d.isConnected)return;loading=true;detail.append(el("p","טוען תנאים וצדדים"));
     try{
      const request={...s,version:v.version};
      const [b,t,r,review,snapshot]=await Promise.all([read("/api/finance-agreement-parties",request,e),exactTerm(v.template_id+":"+v.template_version,"fee-template",e),exactTerm(v.rate_id?v.rate_id+":"+v.rate_version:"","rate-card",e),read("/api/finance-review-status",request,e),read("/api/finance-snapshot-read",request,e)]);
      if(!d.isConnected||!d.open)return;detail.replaceChildren();
    if(!Array.isArray(b?.parties)||!["explicit-draft","unbound-legacy-draft"].includes(b.binding)||b.postable!==false)throw Error("binding");
    detail.append(el("p",b.binding==="explicit-draft"?"שיוך מפורש":"טיוטה ישנה ללא שיוך מפורש"));
    for(const p of b.parties)detail.append(el("p",(labels[p.role]??p.role)+" · "+p.name));
    showTerms(detail,t);showTerms(detail,r);showReview(detail,review,request);showSnapshot(detail,snapshot,request);if(snapshot.status==="saved")showContract(detail,request);
    if(v.version===a.version&&entity.permission==="edit"&&!uncertain)detail.append(btn("יצירת גרסת הסכם חדשה",()=>edit(editor,{...v,id:a.id,parties:b.parties})));
    loaded=true;
    }catch{if(d.isConnected)fail(e);}finally{loading=false;if(!loaded)detail.replaceChildren();}
    });
   }
   if(rows.length===50){const more=btn("גרסאות קודמות",async()=>{if(!valid()||epoch!==e)return;more.disabled=true;try{await appendPage(rows.at(-1).version);more.remove();}catch{fail(e);}});rendered.append(more);}
   }
   await appendPage();lock(false);tell("הגרסאות הקודמות אינן משתנות.");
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
  const preview=el("section");preview.setAttribute("aria-label","סקירת תנאי התמחור");form.append(preview);
  const save=el("button","שמירת טיוטת הסכם");save.type="submit";save.className="primary";form.append(save,btn("ביטול עריכה",()=>target.replaceChildren()));
  let reviewTicket=0,reviewed=null;
  async function review(){
   const ticket=++reviewTicket,e=epoch,tk=tpl.value,rk=rate.value;reviewed=null;save.disabled=true;preview.replaceChildren();
   if(!tk){preview.append(el("p","בחר תבנית לצפייה בתנאיה."));return;}
   preview.append(el("p","טוען תנאי תמחור"));
   try{
    const [t,r]=await Promise.all([exactTerm(tk,"fee-template",e),exactTerm(rk,"rate-card",e)]);
    if(ticket!==reviewTicket||!form.isConnected)return;
    preview.replaceChildren();showTerms(preview,t);showTerms(preview,r);
    if(t.terms.items.some(x=>x.kind==="hourly")&&!r){preview.append(el("p","רכיב שעתי מחייב בחירת מחירון."));return;}
    reviewed={tk,rk};save.disabled=false;
   }catch{if(ticket===reviewTicket&&form.isConnected)fail(e);}
  }
  tpl.addEventListener("change",()=>void review());rate.addEventListener("change",()=>void review());void review();
  form.addEventListener("submit",ev=>{ev.preventDefault();if(!valid()||busy||uncertain||!reviewed||reviewed.tk!==tpl.value||reviewed.rk!==rate.value)return;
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
   if(r?.status!=="saved"||(path.includes("agreement")&&(r.postable!==false||r.state!=="draft"||r.partyBinding!=="explicit-draft"))||(["/api/finance-review-command","/api/finance-snapshot-create","/api/finance-contract-save"].includes(path)&&r.postable!==false)||(path==="/api/finance-contract-save"&&r.deliverable!==false))throw Error("unexpected");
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
