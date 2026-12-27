// Connected LOCAL synthetic preview. No activation or binding to billable work.
export function mountFinanceTerms(host,{workspace,api,current,onOpenMatter}){
 const doc=host.ownerDocument;
 const el=(tag,t)=>{const e=doc.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
 const root=el("details"),summary=el("summary","מחירונים ותבניות שכר טרחה"),panel=el("div"),notice=el("p"),selector=el("div"),list=el("div"),editor=el("div"),history=el("div");
 root.className="palma-disclosure";notice.setAttribute("role","status");root.append(summary,panel);panel.append(el("p","נתוני בדיקה בלבד. גרסאות נשמרות כטיוטות. אין להכניס פרטי לקוח אמיתיים; אין הפעלה או חיוב."),notice,selector,list,editor,history);host.replaceChildren(root);
 let disposed=false,epoch=0,controller=null,entity=null,entities=[],objects=[],receipts=[],pending=null,working=false,uncertain=false;
 const valid=()=>!disposed&&current()&&root.isConnected&&root.open&&!doc.hidden;
 const btn=(t,fn)=>{const b=el("button",t);b.type="button";b.addEventListener("click",fn);return b;};
 const tell=t=>notice.textContent=t;
 const clear=()=>{entity=null;entities=[];objects=[];receipts=[];selector.replaceChildren();list.replaceChildren();editor.replaceChildren();history.replaceChildren();};
 const stop=()=>{epoch++;controller?.abort();controller=null;working=false;pending=null;clear();};
 async function read(path,p){
  const e=epoch,signal=controller.signal;
  const r=await api(path,{workspace,...p},signal);
  if(!valid()||e!==epoch)throw Error("stale");
  if(!Array.isArray(r)||r.length>50)throw Error("unexpected");
  return r;
 }
 function field(parent,label,type="text",value=""){
  const l=el("label",label),i=el("input");i.type=type;i.value=value;i.autocomplete="off";l.append(i);parent.append(l);return i;
 }
 function select(parent,label,options,value){
  const l=el("label",label),s=el("select");for(const [v,t] of options){const o=el("option",t);o.value=v;s.append(o);}s.value=value;l.append(s);parent.append(l);return s;
 }
 const currency=n=>(n/100).toLocaleString("en-IL",{minimumFractionDigits:2,maximumFractionDigits:2});
 function amount(v){if(!/^\d{1,11}(?:\.\d{1,2})?$/.test(v))throw Error("amount");const [whole,frac=""]=v.split(".");const n=Number(whole)*100+Number(frac.padEnd(2,"0"));if(!Number.isSafeInteger(n)||n>1000000000000)throw Error("amount");return n;}
 function int(v,lo,hi){if(!/^\d+$/.test(v)||!Number.isSafeInteger(Number(v))||Number(v)<lo||Number(v)>hi)throw Error("integer");return Number(v);}
 const moneyText=n=>(n/100).toFixed(2);
 const kinds={"rate-card":"מחירון","fee-template":"תבנית שכר טרחה"};
 const componentNames={hourly:"שעתי",fixed:"קבוע",retainer:"ריטיינר",success:"הצלחה (הצעה בלבד)","pro-bono":"פרו-בונו"};
 const levelNames={default:"ברירת מחדל",role:"תפקיד",person:"משתמש",activity:"פעילות"};
 const unitOptions=[1,6,15,30,60].map(v=>[String(v),v+" דקות"]);
 const roundingOptions=[["up","למעלה"],["nearest","לקרוב"],["down","למטה"]];
 function displayTerms(parent,v,kind){
  const ul=el("ul");
  for(const r of v.terms.items){
   const t=kind==="rate-card"?(levelNames[r.level]??"תעריף")+" · "+r.key+" · "+currency(r.rate)+" ₪/שעה · "+r.unit+" דקות":
   (componentNames[r.kind]??"רכיב")+" · "+(r.kind==="fixed"?currency(r.amount)+" ₪":r.kind==="retainer"?currency(r.amount)+" ₪ · "+r.includedMinutes+" דקות · חריגה "+currency(r.overageRate)+" ₪/שעה":r.kind==="success"?(r.basisPoints/100)+"%":r.kind==="hourly"?r.unit+" דקות":"ללא שכר טרחה");
   ul.append(el("li",t));
  }parent.append(ul);
 }
 function lock(){for(const x of panel.querySelectorAll("button,input,select"))x.disabled=true;}
 function deny(){stop();tell("הגישה או הטעינה לא אומתו. הנתונים הוסרו מהמסך.");selector.append(btn("בדיקת הרשאות מחדש",()=>void start()));}
 async function start(){
  stop();if(!valid())return;controller=new AbortController();const e=epoch;tell("טוען ישויות מורשות");
  try{entities=await read("/api/finance-entities",{after:null});drawEntities();}
  catch{if(valid()&&e===epoch){clear();tell("טעינת הרשאות לא הושלמה.");selector.append(btn("טעינה מחדש",()=>void start()));}}
 }
 function drawEntities(){
  selector.replaceChildren();if(!entities.length){tell("אין ישות עם הרשאת תמחור במרחב זה.");return;}
  const opts=[["","בחירת ישות"],...entities.map(x=>[x.id,x.label+" · "+(x.permission==="edit"?"עריכה":"קריאה")])];
  const s=select(selector,"ישות מנפיקה",opts,entity?.id??"");
  s.addEventListener("change",()=>{if(!working)void choose(s.value);});
  if(entities.length%50===0){const more=btn("ישויות נוספות",async()=>{if(working||!valid())return;more.disabled=true;const e=epoch;try{const next=await read("/api/finance-entities",{after:entities.at(-1).id});entities.push(...next);if(next.length)drawEntities();else more.remove();}catch{if(valid()&&e===epoch){deny();}}});selector.append(more);}
  tell(uncertain?"ייתכן ששמירה קודמת בוצעה. בדוק את רשימת הטיוטות לפני יצירה נוספת.":"בחר ישות לניהול טיוטות.");
 }
 async function choose(id){
  if(working||!valid())return;
  epoch++;controller?.abort();controller=new AbortController();entity=entities.find(x=>x.id===id)??null;objects=[];receipts=[];list.replaceChildren();editor.replaceChildren();history.replaceChildren();if(!entity){tell("בחר ישות.");return;}
  const e=epoch;tell("טוען מחירונים ותבניות");
  try{const [o,r]=await Promise.all([read("/api/finance-terms",{entity:id,after:null}),read("/api/finance-term-receipts",{entity:id})]);if(!valid()||e!==epoch)return;objects=o;receipts=r;drawList();tell(uncertain?"בדוק את הרשומות לפני יצירת טיוטה נוספת; תוצאת שמירה קודמת לא אומתה.":"טיוטות בלבד. אין תעריף פעיל.");}
  catch{if(valid()&&e===epoch){objects=[];entity=null;clear();tell("הגישה או הטעינה נכשלה.");selector.append(btn("בדיקת הרשאות מחדש",()=>void start()));}}
 }
 function reviewQueue(){
  const d=el("details"),body=el("div");d.append(el("summary","הסכמים הממתינים לסקירה שלי"),body);
  let ticket=0;
  d.addEventListener("toggle",async()=>{
   const t=++ticket;body.replaceChildren();if(!d.open||!valid()||!entity)return;
   const id=entity.id,e=epoch;const live=()=>valid()&&e===epoch&&ticket===t&&d.isConnected&&d.open;
   async function page(after=null){
    const rows=await read("/api/finance-review-queue",{entity:id,after});if(!live())return;
    if(!rows.length&&!after)body.append(el("p","אין הסכמים זמינים לסקירה עצמאית."));
    for(const r of rows){
     const row=el("div");row.className="finance-terms-row";row.append(el("strong",r.template_title),el("p",r.matter_title+" · גרסה "+r.version),el("p","נשלח: "+r.submitted_at));
     if(typeof onOpenMatter==="function")row.append(btn("פתיחת תיק: "+r.matter_title,()=>{if(live()&&!working)onOpenMatter(r.matter);}));
     body.append(row);
    }
    if(rows.length===50){const more=btn("הסכמים נוספים",async()=>{if(!live()||working)return;more.disabled=true;try{await page(rows.at(-1).agreement);more.remove();}catch{if(live())deny();}});body.append(more);}
   }
   try{await page();}catch{if(live())deny();}
  });
  return d;
 }
 function drawList(){
  list.replaceChildren();if(!entity)return;
  list.append(el("h3","מחירונים ותבניות"));
  const recovery=el("details");recovery.append(el("summary","אישורי שמירה אישיים"),el("p","עד 50 אישורים זמינים. היעדר אישור אינו הוכחה לכשל."));
  for(const r of receipts)recovery.append(el("p",(r.created_at??"מועד לא ידוע")+" · גרסה "+r.response?.version+" · "+r.operation_id));
  if(!receipts.length)recovery.append(el("p","אין אישורים זמינים."));
  list.append(recovery,reviewQueue());
  if(entity.permission==="edit"){if(uncertain){list.append(el("p","תוצאת שמירה קודמת לא אומתה. בדוק את הרשומות לפני המשך."),btn("בדקתי את הרשומות",()=>{uncertain=false;drawList();tell("אפשר להמשיך בעריכת טיוטות.");}));}else list.append(btn("מחירון חדש",()=>edit("rate-card",null,null)),btn("תבנית חדשה",()=>edit("fee-template",null,null)));}
  if(!objects.length)list.append(el("p","אין טיוטות שמורות."));
  for(const o of objects){const row=el("div");row.className="finance-terms-row";row.append(el("strong",o.title),el("p",kinds[o.kind]+" · גרסה "+o.version+" · טיוטה"),btn("גרסאות: "+o.title,()=>void view(o)));list.append(row);}
  if(objects.length&&objects.length%50===0){const more=btn("טיוטות נוספות",async()=>{if(working||!valid())return;more.disabled=true;const e=epoch;try{const next=await read("/api/finance-terms",{entity:entity.id,after:objects.at(-1).id});objects.push(...next);if(next.length)drawList();else more.remove();}catch{if(valid()&&e===epoch){deny();}}});list.append(more);}
 }
 let viewEpoch=0;
 async function view(o){
  if(working||!valid())return;const ticket=++viewEpoch,e=epoch;editor.replaceChildren();history.replaceChildren();tell("טוען גרסאות");
  try{
   const rows=await read("/api/finance-history",{entity:entity.id,object:o.id,before:null});if(ticket!==viewEpoch)return;
   function append(rows){for(const v of rows){const d=el("details");d.append(el("summary","גרסה "+v.version+" · "+v.title+" · "+v.effective_from));displayTerms(d,v,o.kind);d.append(el("p",v.effective_until?"עד "+v.effective_until+" (לא כולל)":"ללא תאריך סיום מוצע"));history.append(d);}}
   history.append(el("h3",o.title+" · היסטוריית גרסאות"));append(rows);
   if(entity.permission==="edit"&&rows[0]?.version===o.version)history.prepend(btn("יצירת גרסה חדשה",()=>edit(o.kind,o,rows[0])),btn("שכפול כטיוטה חדשה",()=>edit(o.kind,null,rows[0])));
   let before=rows.at(-1)?.version;if(rows.length===50){const more=btn("גרסאות קודמות",async()=>{if(working||!valid())return;more.disabled=true;try{const next=await read("/api/finance-history",{entity:entity.id,object:o.id,before});if(ticket!==viewEpoch)return;more.remove();append(next);before=next.at(-1)?.version;if(next.length===50){more.disabled=false;history.append(more);}}catch{if(valid()&&e===epoch&&ticket===viewEpoch){deny();}}});history.append(more);}
   tell("הגרסאות הקודמות נשמרות ללא שינוי.");
  }catch{if(valid()&&e===epoch&&ticket===viewEpoch){deny();}}
 }
 function edit(kind,o,v){
  if(working||uncertain||!valid()||entity?.permission!=="edit")return;++viewEpoch;history.replaceChildren();editor.replaceChildren();
  editor.append(el("h3",o?"גרסה חדשה · "+kinds[kind]:"טיוטה חדשה · "+kinds[kind]));
  const form=el("form");form.className="finance-terms-form";editor.append(form);
  const title=field(form,"שם טיוטה","text",v?.title??"");title.maxLength=120;title.required=true;
  const from=field(form,"תחולה מוצעת","date",v?.effective_from??""),until=field(form,"סיום תחולה מוצע (לא כולל)","date",v?.effective_until??"");from.required=true;
  const items=el("div");form.append(items);const readers=[];
  function add(initial={}){
   if(readers.length>=12)return;const row=el("fieldset");row.append(el("legend",kind==="rate-card"?"תעריף":"רכיב תמחור"));items.append(row);
   let readRow;
   if(kind==="rate-card"){
    const level=select(row,"רמת תעריף",Object.entries(levelNames),initial.level??"default"),key=field(row,"מזהה סינתטי לתפקיד/פעילות/משתמש","text",initial.key??"default"),rate=field(row,"תעריף לשעה (₪)","text",initial.rate==null?"":moneyText(initial.rate));rate.inputMode="decimal";
    const unit=select(row,"יחידת חיוב",unitOptions,String(initial.unit??6)),rounding=select(row,"עיגול",roundingOptions,initial.rounding??"up");
    key.maxLength=80;const update=()=>{key.disabled=level.value==="default";if(key.disabled)key.value="default";};level.addEventListener("change",update);update();
    readRow=()=>({level:level.value,key:key.value,rate:amount(rate.value),unit:Number(unit.value),rounding:rounding.value});
   }else{
    const component=select(row,"סוג רכיב",Object.entries(componentNames),initial.kind??"fixed"),body=el("div"),id=initial.id??"item-"+crypto.randomUUID();row.append(body);
    function fields(seed={}){
     body.replaceChildren();const k=component.value;
     if(k==="hourly"){const unit=select(body,"יחידת חיוב",unitOptions,String(seed.unit??6)),rounding=select(body,"עיגול",roundingOptions,seed.rounding??"up");readRow=()=>({id,kind:k,unit:Number(unit.value),rounding:rounding.value});}
     else if(k==="fixed"||k==="retainer"){
      const a=field(body,"סכום (₪)","text",seed.amount==null?"":moneyText(seed.amount));a.inputMode="decimal";
      if(k==="fixed")readRow=()=>({id,kind:k,amount:amount(a.value)});
      else{const m=field(body,"דקות כלולות","number",String(seed.includedMinutes??"")),r=field(body,"תעריף חריגה (₪/שעה)","text",seed.overageRate==null?"":moneyText(seed.overageRate));r.inputMode="decimal";readRow=()=>({id,kind:k,amount:amount(a.value),includedMinutes:int(m.value,0,100000),overageRate:amount(r.value)});}
     }else if(k==="success"){const b=field(body,"אחוז הצלחה מוצע","text",seed.basisPoints==null?"":moneyText(seed.basisPoints));b.inputMode="decimal";body.append(el("p","הצעה בלבד. אין אימות זכאות או אירוע הצלחה."));readRow=()=>({id,kind:k,basisPoints:amount(b.value)});}
     else{body.append(el("p","ללא שכר טרחה."));readRow=()=>({id,kind:k});}
    }
    component.addEventListener("change",()=>fields());fields(initial);
   }
   const entry={read:()=>readRow(),row};readers.push(entry);row.append(btn("הסרת שורה מהטיוטה",()=>{const i=readers.indexOf(entry);if(i>=0){readers.splice(i,1);row.remove();}}));
  }
  const initial=v?.terms?.items??[{}];if(initial.length>12){editor.replaceChildren(el("p","גרסה זו מכילה יותר מ-12 רכיבים. עריכה בממשק זה עדיין אינה נתמכת; המקור נשמר."));return;}
  initial.forEach(add);form.append(btn("הוספת "+(kind==="rate-card"?"תעריף":"רכיב"),()=>add()));
  const save=el("button","שמירת גרסת טיוטה");save.type="submit";save.className="primary";form.append(save,btn("ביטול עריכת טיוטה",()=>{if(!working){editor.replaceChildren();tell("העריכה המקומית נסגרה ללא שמירה.");}}));
  form.addEventListener("submit",ev=>{ev.preventDefault();if(!valid()||working)return;try{
   if(!title.value.trim()||!from.value||(until.value&&until.value<=from.value)||!readers.length)throw Error("fields");
   const terms={currency:"ILS",items:readers.map(r=>r.read())};const keys=terms.items.map(r=>kind==="rate-card"?r.level+":"+r.key:r.id);if(new Set(keys).size!==keys.length||terms.items.some(r=>kind==="rate-card"?r.rate<=0||!/^[A-Za-z0-9_.-]{1,80}$/.test(r.key):r.kind==="success"?r.basisPoints>10000:r.kind==="retainer"?r.overageRate<=0:false)||new TextEncoder().encode(JSON.stringify(terms)).length>6500)throw Error("terms");
   pending={workspace,entity:entity.id,object:o?.id??null,operation:crypto.randomUUID(),expected:o?.version??0,kind,title:title.value.trim(),from:from.value,until:until.value||null,terms};void commit();
  }catch{tell("בדוק את השדות, הסכומים ותאריכי התחולה.");}});
  tell("עריכה יוצרת גרסה חדשה; לא מופעל חיוב.");
 }
 async function commit(){
  if(!pending||!valid()||working)return;working=true;lock();const e=epoch,request=pending;tell("שומר טיוטה");
  try{
   const r=await api("/api/finance-save",request);
   if(!valid()||e!==epoch)return;
   if(r?.status==="conflict"){uncertain=false;pending=null;working=false;clear();tell("הגרסה השתנתה. טען מחדש לפני שמירה.");selector.append(btn("טעינה מחדש",()=>void start()));return;}
   if(r?.status!=="saved"||r.state!=="draft"||r.postable!==false)throw Error("unexpected");
   uncertain=false;pending=null;working=false;const id=request.entity;await start();if(valid()&&entities.some(x=>x.id===id)){const select=selector.querySelector("select");if(select)select.value=id;await choose(id);if(valid()&&entity?.id===id)tell("גרסת טיוטה נשמרה. לא בוצע חיוב.");}
  }catch{
   if(!valid()||e!==epoch)return;working=false;uncertain=true;clear();tell("השמירה לא אומתה. אין ליצור טיוטה נוספת לפני בירור.");
   selector.append(btn("בדיקת אותה שמירה מחדש",()=>{if(pending)void commit();}));
   selector.append(btn("ויתור על הניסיון ובדיקת הרשימה",()=>{pending=null;void start();}));
  }
 }
 function hide(){if(working||pending)uncertain=true;stop();root.open=false;tell(uncertain?"ייתכן ששמירה קודמת בוצעה. בדוק את הרשימה לפני יצירת טיוטה נוספת.":"");}
 root.addEventListener("toggle",()=>{if(root.open){void start();}else{if(working||pending)uncertain=true;stop();}});
 function onVisibility(){if(doc.hidden)hide();}
 doc.addEventListener("visibilitychange",onVisibility);
 return ()=>{disposed=true;stop();doc.removeEventListener("visibilitychange",onVisibility);host.replaceChildren();};
}
