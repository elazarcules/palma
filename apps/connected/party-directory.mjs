// Workspace directory: local synthetic preview only. No browser persistence.
export function mountPartyDirectory(host,{workspace,api,current,matters,onMatterChanged}){
 const doc=host.ownerDocument,el=(tag,t)=>{const n=doc.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
 const root=el("details"),status=el("p"),body=el("div");root.className="palma-disclosure matter-commercial";
 root.append(el("summary","לקוחות וצדדים"),status,body);status.setAttribute("role","status");host.replaceChildren(root);
 let epoch=0,controller=null,disposed=false,busy=false,pending=null,uncertain=false,rows=[],canCreate=false,selected=null,related=[],receipts=[];
 const valid=()=>!disposed&&current()&&root.isConnected&&root.open&&!doc.hidden;
 const tell=t=>status.textContent=t;
 const btn=(t,fn)=>{const b=el("button",t);b.type="button";b.addEventListener("click",()=>{if(valid()&&!busy)fn();});return b;};
 const labels={client:"לקוח",payer:"משלם","service-recipient":"מקבל שירות",beneficiary:"מוטב","opposing-party":"צד שכנגד",other:"אחר"};
 function clear(){rows=[];selected=null;related=[];receipts=[];canCreate=false;body.replaceChildren();}
 function stop(){epoch++;controller?.abort();controller=null;if(pending)uncertain=true;pending=null;busy=false;clear();}
 function check(e){if(!valid()||e!==epoch)throw Error("stale");}
 async function read(path,p,e){const r=await api(path,{workspace,...p},controller.signal);check(e);return r;}
 async function list(path,p,e){const all=[];let after=null;for(let i=0;i<5;i++){const a=await read(path,{...p,after},e);if(!Array.isArray(a)||a.length>50)throw Error("page");all.push(...a);if(a.length<50)return all;const next=a.at(-1)?.id;if(!next||after===next)throw Error("cursor");after=next;}throw Error("bound");}
 function error(e){if(valid()&&e===epoch){stop();tell("הנתונים או ההרשאה לא אומתו.");body.append(btn("טעינה מחדש",()=>void start()));}}
 async function start(id=null){
  stop();if(!valid())return;controller=new AbortController();const e=epoch;busy=true;tell("טוען לקוחות וצדדים");
  try{
   const [p,c,r]=await Promise.all([list("/api/party-list",{},e),read("/api/party-capabilities",{},e),read("/api/party-receipts",{},e)]);
   if(typeof c?.can_create!=="boolean"||!Array.isArray(r)||r.length>50)throw Error("capability");
   rows=p;canCreate=c.can_create;receipts=r;selected=rows.find(x=>x.id===id)??null;
   if(selected)related=await list("/api/party-matter-list",{party:selected.id},e);
   check(e);busy=false;draw();tell(uncertain?"תוצאת שמירה קודמת לא אומתה. בדוק רשומות ואישורי שמירה.":"נתוני בדיקה בלבד. אין בדיקת ניגוד עניינים.");
  }catch{error(e);}
 }
 function field(parent,label){const l=el("label",label),i=el("input");i.autocomplete="off";i.required=true;l.append(i);parent.append(l);return i;}
 function select(parent,label,opts){const l=el("label",label),s=el("select");s.setAttribute("aria-label",label);for(const [v,t] of opts){const o=el("option",t);o.value=v;s.append(o);}l.append(s);parent.append(l);return s;}
 function form(parent,action){
  const f=el("form");f.className="finance-terms-form";parent.append(f);
  let name,kind,title,matter,role;
  if(action==="create"){name=field(f,"שם לקוח או צד");name.maxLength=160;kind=select(f,"סוג צד",[["unspecified","טרם סווג"],["individual","אדם"],["organization","ארגון"]]);}
  else{role=select(f,"תפקיד בתיק",Object.entries(labels));
   if(action==="new-matter"){title=field(f,"שם תיק חדש");title.maxLength=240;}
   else{matter=select(f,"תיק קיים",[["","בחירת תיק"],...matters.map(m=>[m.id,m.title])]);matter.required=true;}
  }
  const b=el("button",action==="create"?"יצירת צד עצמאי":action==="new-matter"?"פתיחת תיק ושיוך":"שיוך לתיק");b.type="submit";f.append(b);
  f.addEventListener("submit",ev=>{ev.preventDefault();if(!valid()||busy||uncertain||!canCreate)return;
   if(action!=="create"&&!selected?.can_link)return;
   if(name&&!name.value.trim()||title&&!title.value.trim()||matter&&!matter.value)return;
   void commit({workspace,operation:crypto.randomUUID(),action,party:action==="create"?null:selected.id,matter:matter?.value??null,name:name?.value.trim()??null,kind:kind?.value??null,role:role?.value??null,title:title?.value.trim()??null});
  });
 }
 function draw(){
  body.replaceChildren();
  const recovery=el("details");recovery.append(el("summary","אישורי שמירה אישיים"),el("p","עד 50 פעולות שהושלמו ועדיין מותר לצפות בהן. היעדר אישור אינו הוכחה לכשל."));
  for(const r of receipts)recovery.append(el("p",r.created_at+" · "+r.operation_id+" · "+(rows.find(p=>p.id===r.response?.party)?.display_name??"צד")));
  if(!receipts.length)recovery.append(el("p","אין אישורים זמינים."));
  body.append(recovery);
  if(uncertain)body.append(btn("בדקתי את הרשומות ואישורי השמירה",()=>{uncertain=false;draw();}));
  if(canCreate&&!uncertain){const d=el("details");d.append(el("summary","לקוח או צד חדש ללא תיק"));form(d,"create");body.append(d);}
  const q=field(body,"סינון לקוחות וצדדים");q.required=false;q.type="search";
  const listBox=el("div");body.append(listBox);
  function filter(){listBox.replaceChildren();const needle=q.value.trim().toLocaleLowerCase("he");for(const p of rows.filter(p=>p.display_name.toLocaleLowerCase("he").includes(needle))){const b=btn(p.display_name,()=>void start(p.id));b.setAttribute("aria-pressed",String(selected?.id===p.id));listBox.append(b);}}
  q.addEventListener("input",filter);filter();
  if(!rows.length)body.append(el("p","אין צדדים זמינים."));
  if(!selected)return;
  const detail=el("section");detail.append(el("h3",selected.display_name),el("p",({individual:"אדם",organization:"ארגון",unspecified:"טרם סווג"})[selected.kind]??"צד"),el("h4","תיקים מורשים"));
  for(const m of related){const row=el("div");row.className="finance-terms-row";row.append(el("strong",m.title),el("p",m.roles.map(r=>labels[r]??r).join(" · ")));detail.append(row);}
  if(!related.length)detail.append(el("p","אין תיקים זמינים לצד זה."));
  if(canCreate&&selected.can_link&&!uncertain)for(const [a,t] of [["new-matter","פתיחת תיק חדש לצד"],["link","שיוך לתיק קיים"]]){const d=el("details");d.append(el("summary",t));form(d,a);detail.append(d);}
  body.append(detail);
 }
 async function commit(p){
  if(!valid()||busy)return;pending=p;busy=true;for(const n of body.querySelectorAll("input,select,button"))n.disabled=true;const e=epoch;tell("שומר");
  try{
   const r=await api("/api/party-command",p);check(e);if(r?.status!=="saved"||typeof r.party!=="string")throw Error("response");
   pending=null;uncertain=false;busy=false;
   if(p.action==="new-matter"||p.action==="link"){if(typeof onMatterChanged==="function"){await onMatterChanged();return;}}
   await start(r.party);if(valid())tell("הצד נשמר.");
  }catch{
   if(!valid()||epoch!==e)return;busy=false;uncertain=true;clear();tell("תוצאת השמירה לא אומתה. אין ליצור רשומה נוספת לפני בדיקה.");
   body.append(btn("בדיקת אותה שמירה מחדש",()=>{if(pending)void commit(pending);}),btn("בדיקת הרשומות ואישורי השמירה",()=>{const id=pending?.party;pending=null;void start(id);}));
  }
 }
 root.addEventListener("toggle",()=>{if(root.open)void start();else stop();});
 function visibility(){if(doc.hidden){stop();root.open=false;}}
 doc.addEventListener("visibilitychange",visibility);
 return ()=>{disposed=true;stop();doc.removeEventListener("visibilitychange",visibility);host.replaceChildren();};
}
