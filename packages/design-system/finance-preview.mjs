// @palma-gap finance.accounting-ledger
// @palma-gap finance.bank-reconciliation
// @palma-gap finance.trust-controls
// @palma-gap finance.tax-reporting
// @palma-gap finance.expense-capture
import {glide,motionEnter,cancelMotion} from "./flow.mjs";
import {mountFinanceComposer} from "./finance-composer.mjs";
import {semanticLabel} from "./semantic.mjs";
import {FINANCE_INTENTS,parseDemoAgorot,FINANCE_EVENTS,financeEvent,financeActionGuide} from "./finance-draft.mjs";
import {DOCUMENT_CHOICES,CHARGE_STATES,createFinanceWorkspace,financeWorkQueue,financeProvenance} from "./finance-workspace.mjs";
import {hourlyDemo} from "./finance-pricing.mjs";
import {previewDemoCredit} from "./finance-correction-reference.mjs";
import {mountActionReview} from "./surface-controller.mjs";
// Synthetic workspace preview: only in-memory fixture records and no external operations.
export function mountFinancePreview(host,{initial="overview",allowed=()=>true,workspace=createFinanceWorkspace(),scope="demo",data=()=>({people:[],matters:[]}),contextMatter=null,contextClient=null}={}){
 const doc=host.ownerDocument;
 const el=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const tabs=[["overview","סקירה"],["income","הכנסות וגבייה"],["expenses","הוצאות"],["accounts","חשבונות ונאמנויות"],["period","דוחות ותקופות"]].filter(([id])=>!(contextMatter||contextClient)||["income","expenses"].includes(id));
 const root=el("section",undefined,"pf-preview");root.setAttribute("aria-label","Palma Finance — תצוגת דוגמה");
 let current=tabs.some(([id])=>id===initial)?initial:tabs[0][0],composer=null,disposed=false,accountKind="bank",accountId=null,chargeFilter="all",selectedCharges=new Set(),expenseKind=contextMatter||contextClient?"client":"office";
 const button=(label,fn,cls="quiet")=>{const b=el("button",label,cls);b.type="button";b.addEventListener("click",()=>{if(!disposed&&allowed()&&root.isConnected)fn();});return b;};
 function card(title,description){const s=el("section",undefined,"pf-card");s.append(el("h2",title));if(description)s.append(el("p",description,"muted"));return s;}
 function provenance(record){
  const p=financeProvenance(record),d=el("details",undefined,"pf-provenance");d.append(el("summary","מקור הרשומה"),el("p",p.origin,"muted"));
  if(p.id)d.append(el("p","מזהה מקומי: "+p.id,"pf-source-id"));
  if(p.source)d.append(el("p","חשבון עסקה מקור: "+p.source,"pf-source-id"));
  if(p.sourceCount!==null)d.append(el("p","חיובים מקוריים: "+p.sourceCount,"muted"));
  if(Array.isArray(record.ids))for(const id of record.ids)d.append(el("p",id,"pf-source-id"));
  d.append(el("p","אין אסמכתה חשבונאית תקפה או אימות חיצוני.","muted"));return d;
 }
 function pair(parent,title,description,action,record=null){const r=el("div",undefined,"pf-row palma-template-row"),body=el("div");body.append(el("h3",title),el("p",description,"muted"));if(record){r.dataset.financeRecord=record.id;body.append(provenance(record));}r.append(body);if(action)r.append(action);parent.append(r);return r;}
 function go(id){if(!tabs.some(([key])=>key===id)||id===current&&!composer)return;draftComposer.close({restore:false});current=id;composer=null;render(true);}
 const future=(label="טרם זמין")=>el("span",label,"pf-future");
 const notice=el("p","תצוגת דוגמה בלבד · אין נתונים כספיים אמיתיים, הפקת מסמכים תקפים או חיבור לספק.","pf-notice");
 const nav=el("nav",undefined,"pf-nav palma-glide-nav");nav.setAttribute("aria-label","ניווט כספים");if(contextMatter||contextClient)nav.dataset.financeContext="true";
 const controls=new Map();for(const [id,label] of tabs){const b=button(label,()=>go(id),"quiet nav-button");b.dataset.financeTab=id;controls.set(id,b);nav.append(b);}
 const body=el("div",undefined,"pf-body");root.append(notice,nav,body);
 const draftComposer=mountFinanceComposer(root,{allowed:()=>!disposed&&allowed(),family:"finance"});
 let review=null;
 root.dispose=()=>{if(disposed)return;disposed=true;draftComposer.destroy();review?.destroy();selectedCharges.clear();};
 function openCharge(){if(current!=="income")go("income");const disclosure=body.querySelector("[data-finance-charge-create]");if(!disclosure)return;disclosure.open=true;const summary=disclosure.querySelector("summary");summary?.focus({preventScroll:true});disclosure.scrollIntoView({block:"nearest",behavior:"instant"});}
 const contextLabel=()=>contextMatter?matterName(contextMatter)+" · תיק דמה":contextClient?clientName(contextClient)+" · לקוח דמה":"";
 const money=n=>new Intl.NumberFormat("he-IL",{style:"currency",currency:"ILS"}).format(n/100);
 const scopedClients=()=>data().people.filter(p=>p.kind==="client"&&(!contextClient||p.id===contextClient)&&(!contextMatter||data().matters.some(m=>m.id===contextMatter&&m.clientIds.includes(p.id))));
 const clientName=id=>data().people.find(p=>p.id===id)?.name??"ללא שיוך";
 const matterName=id=>data().matters.find(m=>m.id===id)?.title??"ללא תיק";
 function selectField(parent,label,choices,value,change){const l=el("label",label),s=el("select");s.setAttribute("aria-label",label);for(const [id,name] of choices){const o=el("option",name);o.value=id;s.append(o);}s.value=value;if(change)s.addEventListener("change",()=>change(s.value));l.append(s);parent.append(l);return s;}
 function confirm(trigger,heading,fields,commit,confirmLabel="אישור הדמיה"){
  review??=mountActionReview(root,{family:"finance",allowed:()=>!disposed&&allowed(),idPrefix:"pf-work-review"});
  const revision=workspace.revision(scope,data());
  review.open(trigger,{heading,notice:"נתוני דמה בלבד. לא יופק מסמך תקף ולא תתבצע תנועה כספית.",fields:[...fields,["בקרת סקירה","אם הנתונים ישתנו, יש לפתוח סקירה חדשה"]],confirmLabel,commit:()=>{if(disposed||!allowed()||workspace.revision(scope,data())!==revision||!commit())return null;return ()=>render(true);}});
 }
 function calculators(){
  const p=card("כלי תמחור ותיקון","מחשבונים סינתטיים בלבד. אינם משנים חיובים, מסמכים או יתרות.");
  const field=(parent,label)=>{const l=el("label",label),i=el("input");i.type="text";i.inputMode="decimal";i.setAttribute("autocomplete","off");l.append(i);parent.append(l);return i;};
  const rateBox=el("details",undefined,"pf-optional-guide");rateBox.append(el("summary","מחירון שעתי - בדיקת חישוב"));
  const form=el("div",undefined,"pf-work-form");const rate=field(form,"תעריף לשעה בדמו (₪)"),minutes=field(form,"דקות עבודה בדמו");
  minutes.inputMode="numeric";const unit=selectField(form,"יחידת חיוב בדמו",[[1,"דקה"],[6,"6 דקות"],[15,"15 דקות"],[30,"30 דקות"]],"6");
  const rounding=selectField(form,"עיגול זמן בדמו",[["up","למעלה"],["nearest","לקרוב"],["down","למטה"]],"up");
  const result=el("p","הזן תעריף ודקות עבודה.","pf-event-advice");result.setAttribute("role","status");
  function calculate(){if(disposed||!allowed()||!root.isConnected)return;const r=hourlyDemo({rate:parseDemoAgorot(rate.value),minutes:/^\d{1,6}$/.test(minutes.value)?Number(minutes.value):NaN,unit:Number(unit.value),rounding:rounding.value});result.textContent=r.ok?"זמן בפועל: "+r.actualMinutes+" דקות · לחיוב: "+r.billableMinutes+" דקות · "+money(r.amount)+" לפני מע״מ":"נדרש תעריף חיובי וזמן תקין.";}
  form.append(button("חישוב מחיר לדוגמה",calculate),result);rateBox.append(form);
  const creditBox=el("details",undefined,"pf-optional-guide");creditBox.append(el("summary","זיכוי חלקי - בדיקת השפעה"),el("p","חשבונית מס/קבלה מדומה ששולמה במלואה: "+money(118000)+". אין פעולה כספית.","muted"));
  const creditForm=el("div",undefined,"pf-work-form"),credit=field(creditForm,"סכום זיכוי בדמו (₪)"),effect=el("p","הזן סכום לבדיקת השפעה.","pf-event-advice");effect.setAttribute("role","status");
  const fixture={mode:"synthetic-only",entity:"demo",id:"demo-invoice",revision:1,kind:"invoice-receipt",issuance:"issued-fixture",outcome:"known",period:"open-fixture",currency:"ILS",paid:118000,refunded:0,lines:[{id:"line",gross:118000,credited:0}]};
  creditForm.append(button("סקירת זיכוי לדוגמה",()=>{const r=previewDemoCredit(fixture,{entity:"demo",revision:1,lines:[{id:"line",amount:parseDemoAgorot(credit.value)}]});effect.textContent=r.ok?"יתרה לזכות הלקוח: "+money(r.customerCredit)+" · יתרה לחיוב: "+money(r.receivable)+" · נדרשת סקירת רכיב התקבול. לא הוחזר כסף ולא חושב מע״מ.":"הזן סכום חיובי שאינו עולה על סכום המקור.";}),effect);creditBox.append(creditForm);p.append(rateBox,creditBox);return p;
 }
 function eventChooser(){
  const section=el("details",undefined,"pf-optional-guide");section.append(el("summary","לא בטוח מה לבחור? מה קרה?"),el("p","בחר את האירוע לקבלת הכוונה. זו המחשה בלבד, לא קביעה של חבות מס.","muted"));
  section.dataset.financeSection="intent";
  const select=selectField(section,"מה קרה?",[["","בחירת פעולה"],...FINANCE_EVENTS.map(e=>[e.id,e.label])],"");
  const advice=el("div",undefined,"pf-event-advice");advice.setAttribute("role","status");advice.setAttribute("aria-live","polite");
  const start=button("פתיחת טיוטת דמה",()=>{const event=financeEvent(select.value);if(event?.intent)draftComposer.open(event.intent,start,{contextLabel:contextMatter?matterName(contextMatter)+" · תיק דמה":contextClient?clientName(contextClient)+" · לקוח דמה":""});},"primary");
  function refresh(){const event=financeEvent(select.value);advice.replaceChildren();start.disabled=!event?.intent;start.hidden=!event?.intent;if(!event)return;
   advice.append(el("h3",event.document),el("p",event.guidance,"muted"));
   if(!event.intent)advice.append(el("p","מסלול זה טרם מחובר לאשף.","muted"));
  }
  select.addEventListener("change",refresh);section.append(advice,start);refresh();return section;
 }
 function workQueue(){
  const items=financeWorkQueue(workspace.read(scope,data()),{clientId:contextClient,matterId:contextMatter});
  const q=card("דורש טיפול","מבוסס על רשומות הדמו הקיימות בלבד. לא בדיקת שלמות ספרים או יתרות.");q.dataset.financeSection="work-queue";
  if(!items.length)q.append(el("p","אין פריטים לטיפול ברשומות הדמו המוצגות.","muted"));
  for(const item of items){
   const action=button("פתיחה",()=>{
    if(item.kind==="charge"){chargeFilter=item.filter;selectedCharges.clear();}
    if(item.kind==="account"){accountKind=item.accountKind;accountId=item.accountId;}
    if(current===item.tab)render(true);else go(item.tab);
    const row=[...body.querySelectorAll("[data-finance-record]")].find(r=>r.dataset.financeRecord===item.id);
    const heading=row?.querySelector("h3");if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});row.scrollIntoView({block:"nearest",behavior:"instant"});}
   });action.setAttribute("aria-label","פתיחה: "+item.title+" · "+item.reason);pair(q,item.title,item.reason,action);
  }return q;
 }
 function renderCharges(){
  const state=workspace.read(scope,data()),p=card("חיובים","חיובי דוגמה לפי לקוח ותיק. רק חיובים שאושרו ניתנים לריכוז.");p.dataset.financeSection="charges";
  const disclosure=el("details",undefined,"pf-charge-create");disclosure.dataset.financeChargeCreate="true";disclosure.append(el("summary","רישום חיוב"));
  const guide=financeActionGuide("charge"),example=el("section",undefined,"pf-action-example");example.setAttribute("aria-label","מתי משתמשים");example.append(el("h3","לדוגמה"),el("p",guide.example),el("p",guide.difference,"muted"));disclosure.append(example);
  const create=el("div",undefined,"pf-work-form"),kind=selectField(create,"סוג חיוב",[["time","שעות עבודה"],["fee","שכר טרחה"],["hearing","דיון"],["expense","הוצאה לחיוב"]],"time");
  const clients=scopedClients(),client=selectField(create,"לקוח לחיוב",[["","בחירת לקוח"],...clients.map(p=>[p.id,p.name])],clients.length===1?clients[0].id:"",()=>{fill();validate();});
  const matter=selectField(create,"תיק לחיוב",[["","ללא תיק"]],"");
  function fill(){matter.replaceChildren();for(const [id,label] of [["","ללא תיק"],...data().matters.filter(m=>m.clientIds.includes(client.value)&&(!contextMatter||m.id===contextMatter)).map(m=>[m.id,m.title])]){const o=el("option",label);o.value=id;matter.append(o);}if(contextMatter&&[...matter.options].some(o=>o.value===contextMatter)){matter.value=contextMatter;matter.disabled=true;}}
  fill();
  const label=el("label","סכום חיוב לדוגמה (₪)"),amount=el("input");amount.type="text";amount.inputMode="decimal";amount.maxLength=10;amount.autocomplete="off";label.append(amount);create.append(label);
  const add=button("סקירת חיוב חדש",()=>{const d={kind:kind.value,clientId:client.value,matterId:matter.value||null,amount:parseDemoAgorot(amount.value)};confirm(add,"סקירת חיוב חדש",[["סוג",kind.selectedOptions[0].textContent],["לקוח",clientName(d.clientId)],["תיק",matterName(d.matterId)],["סכום",money(d.amount)]],()=>workspace.addCharge(scope,data(),d),"שמירת חיוב כטיוטה");});
  function validate(){add.disabled=!client.value||parseDemoAgorot(amount.value)===null;}amount.addEventListener("input",validate);create.append(add);validate();disclosure.append(create);p.append(disclosure);
  selectField(p,"סטטוס חיוב",[["all","כל הסטטוסים"],...Object.entries(CHARGE_STATES)],chargeFilter,v=>{chargeFilter=v;selectedCharges.clear();render();});
  for(const c of state.charges.filter(c=>(!contextMatter||c.matterId===contextMatter)&&(!contextClient||c.clientId===contextClient)&&(chargeFilter==="all"||c.status===chargeFilter))){
   const actions=el("div",undefined,"pf-work-actions");
   if(c.status==="approved"){const l=el("label","בחירה"),box=el("input");box.type="checkbox";box.setAttribute("aria-label","בחירת חיוב: "+c.title);box.checked=selectedCharges.has(c.id);box.addEventListener("change",()=>{if(box.checked)selectedCharges.add(c.id);else selectedCharges.delete(c.id);syncGroup();});l.append(box);actions.append(l);}
   const next={draft:["review","העברה לבחינה"],review:["approved","אישור לחיוב"],approved:["review","החזרה לבחינה"]}[c.status];
   if(next){const b=button(next[1],()=>confirm(b,next[1],[["חיוב",c.title],["סכום",money(c.amount)],["לקוח",clientName(c.clientId)]],()=>{selectedCharges.delete(c.id);return workspace.transition(scope,data(),c.id,next[0]);}));actions.append(b);}
   pair(p,c.title,clientName(c.clientId)+" · "+matterName(c.matterId)+" · "+money(c.amount)+" · "+CHARGE_STATES[c.status],actions,c);
  }
  const summary=el("p","","muted");summary.setAttribute("role","status");
  const actions=el("div",undefined,"pf-work-actions");
  const group=(type,trigger)=>{const ids=[...selectedCharges],plan=workspace.preview(scope,data(),ids,type);if(!plan)return;confirm(trigger,type==="request"?"ריכוז לחשבון עסקה":"ריכוז לחשבונית מס",[["לקוח",clientName(plan.clientId)],["חיובים",String(ids.length)],["סכום לפני חישוב מס",money(plan.amount)]],()=>{const result=workspace.group(scope,data(),ids,type);if(result)selectedCharges.clear();return result;});};
  const request=button("ריכוז לחשבון עסקה",()=>group("request",request),"primary"),invoice=button("ריכוז לחשבונית מס",()=>group("invoice",invoice));actions.append(request,invoice);p.append(summary,actions);
  function syncGroup(){const plan=workspace.preview(scope,data(),[...selectedCharges],"request");summary.textContent=plan?selectedCharges.size+" חיובים · "+money(plan.amount):selectedCharges.size?"יש לבחור חיובים מאושרים של אותו לקוח.":"בחר חיובים מאושרים לריכוז.";request.disabled=invoice.disabled=!plan;}
  syncGroup();
  const q=card("חשבונות עסקה וחשבוניות","ריכוזים פנימיים בדמו בלבד, ללא מספור או הפקה חשבונאית.");
  const groups=state.groups.filter(g=>(!contextClient||g.clientId===contextClient)&&(!contextMatter||g.ids.every(id=>state.charges.some(c=>c.id===id&&c.matterId===contextMatter))));
  if(!groups.length)q.append(el("p","אין ריכוזים בהקשר הנוכחי.","muted"));
  for(const g of groups){
   let actions=null;
   if(g.type==="request"&&g.status==="open"){
    actions=el("div",undefined,"pf-work-actions");
    const close=button("סגירה לחשבונית מס",()=>confirm(close,"סקירת סגירת חשבון עסקה",[["לקוח",clientName(g.clientId)],["סכום",money(g.amount)]],()=>workspace.closeRequest(scope,data(),g.id)));
    const cancel=button("ביטול ריכוז",()=>confirm(cancel,"ביטול ריכוז בדמו",[["מקור",g.id],["לקוח",clientName(g.clientId)],["חיובים שיוחזרו לאישור",String(g.ids.length)],["השפעה","הריכוז יישמר כמבוטל; החיובים יהיו זמינים לריכוז מחדש"]],()=>{const ok=workspace.cancelRequest(scope,data(),g.id);if(ok)selectedCharges.clear();return ok;},"אישור ביטול ריכוז"));
    actions.append(close,cancel);
   }
   const status={closed:"סגור",open:"פתוח",cancelled:"מבוטל",simulated:"חויב בדמו"}[g.status]??"לא ידוע";
   pair(q,(g.type==="request"?"חשבון עסקה":"חשבונית מס")+" · דמה",clientName(g.clientId)+" · "+money(g.amount)+" · "+status,actions,g);
  }
  body.append(p,q);
 }
 function renderExpenses(){
  const p=card("קליטת הוצאה","הזנת טיוטה מקומית בלבד. אין העלאת מסמכים, רישום בספרים או תשלום.");
  selectField(p,"סוג הוצאה",(contextMatter||contextClient)?[["client","הוצאות לקוח / תיק"]]:[["office","הוצאות משרד"],["client","הוצאות לקוח / תיק"]],expenseKind,v=>{expenseKind=v;render();});
  const clients=scopedClients();
  let client=null,matter=null;
  if(expenseKind==="client"){
   client=selectField(p,"לקוח להוצאה",[["","בחירת לקוח"],...clients.map(p=>[p.id,p.name])],clients.length===1?clients[0].id:"",()=>{fillMatters();validate();});
   matter=selectField(p,"תיק להוצאה",[["","ללא תיק"]],"");
   function fillMatters(){matter.replaceChildren();for(const [id,name] of [["","ללא תיק"],...data().matters.filter(m=>m.clientIds.includes(client.value)&&(!contextMatter||m.id===contextMatter)).map(m=>[m.id,m.title])]){const o=el("option",name);o.value=id;matter.append(o);}if(contextMatter&&[...matter.options].some(o=>o.value===contextMatter)){matter.value=contextMatter;matter.disabled=true;}}
   fillMatters();
  }
  const label=el("label","סכום דוגמה (₪)"),amount=el("input");amount.type="text";amount.inputMode="decimal";amount.maxLength=10;amount.autocomplete="off";label.append(amount);p.append(label);
  const save=button("סקירת הוצאה",()=>{const draft={kind:expenseKind,clientId:client?.value||null,matterId:matter?.value||null,amount:parseDemoAgorot(amount.value)};confirm(save,"סקירת הוצאה",[["סוג",draft.kind==="office"?"משרד":"לקוח / תיק"],["לקוח",clientName(draft.clientId)],["תיק",matterName(draft.matterId)],["סכום",money(draft.amount)]],()=>workspace.addExpense(scope,data(),draft),"שמירת טיוטת הוצאה");},"primary");
  function validate(){save.disabled=parseDemoAgorot(amount.value)===null||expenseKind==="client"&&!client?.value;}amount.addEventListener("input",validate);validate();p.append(save);body.append(p);
  for(const [kind,title] of [["office","הוצאות משרד"],["client","הוצאות לקוחות ותיקים"]].filter(([kind])=>!(contextMatter||contextClient)||kind==="client")){const q=card(title,"טיוטות הוצאות לפי סיווג");const rows=workspace.read(scope,data()).expenses.filter(e=>e.kind===kind&&(!contextMatter||e.matterId===contextMatter)&&(!contextClient||e.clientId===contextClient));if(!rows.length)q.append(el("p","אין טיוטות הוצאה.","muted"));for(const e of rows)pair(q,"הוצאה בדמו",money(e.amount)+" · "+(e.kind==="office"?"משרד":clientName(e.clientId)+" · "+matterName(e.matterId))+" · טיוטה",null,e);body.append(q);}
  if(contextMatter||contextClient)return;
  const self=card("חשבונית עצמית","רישום מתקדם בצד ההוצאות, במקרים המותרים לפי הדין. אינו תחליף לחשבונית רגילה.");const trigger=button("המחשה",()=>draftComposer.open("חשבונית עצמית",trigger));pair(self,"סקירת חשבונית עצמית","נדרשים סוג העסקה, פרטי הצד השני, עילת החיוב ואישור חשבונאי.",trigger);body.append(self);
 }
 function renderAccounts(){
  const p=card("חשבונות וקופות","כספי המשרד מופרדים מכספים המוחזקים עבור לקוחות. יתרות דמה בלבד, ללא חיבור לבנק.");
  selectField(p,"סוג חשבון",[["bank","חשבונות בנק וקופות משרד"],["trust","חשבונות נאמנות"],["deposit","חשבונות פיקדונות"]],accountKind,v=>{accountKind=v;accountId=null;render();});
  const clients=data().people.filter(p=>p.kind==="client");
  const choices=[["","בחירת לקוח"],...clients.map(p=>[p.id,p.name])];
  const setup=el("div",undefined,"pf-work-form");
  const ownership=selectField(setup,"אופי החשבון",accountKind==="bank"?[["general","כללי"]]:[["general","כללי"],["private","ייעודי ללקוח"]],"general",()=>syncSetup());
  const owner=accountKind==="bank"?null:selectField(setup,"לקוח לחשבון",choices,"",()=>syncSetup());
  const add=button("סקירת חשבון חדש",()=>{const draft={kind:accountKind,ownership:ownership.value,clientId:ownership.value==="private"?owner.value:null};confirm(add,"פתיחת חשבון דמה",[["סוג",accountKind==="bank"?"בנק":accountKind==="trust"?"נאמנות":"פיקדון"],["אופי",ownership.selectedOptions[0].textContent],["לקוח",clientName(draft.clientId)]],()=>{const result=workspace.addAccount(scope,data(),draft);if(result)accountId=result.id;return result;});});
  function syncSetup(){if(owner){owner.parentElement.hidden=ownership.value!=="private";add.disabled=ownership.value==="private"&&!owner.value;}else add.disabled=false;}setup.append(add);syncSetup();p.append(setup);
  const accounts=workspace.read(scope,data()).accounts.filter(a=>a.kind===accountKind);
  for(const a of accounts){const action=button("פתיחת כרטסת",()=>{accountId=a.id;render();});action.setAttribute("aria-label","פתיחת כרטסת: "+a.label);pair(p,a.label,(a.ownership==="general"?"כללי":"ייעודי · "+clientName(a.clientId))+" · יתרה לדוגמה "+money(a.entries.reduce((n,e)=>n+e.amount,0)),action,a);}
  body.append(p);
  const active=accounts.find(a=>a.id===accountId);if(active){
   const q=card(active.label,"כרטסת דמה. אין העברה בנקאית, הפקדה או משיכה אמיתית.");
   for(const e of active.entries)pair(q,e.label,(e.clientId?clientName(e.clientId)+" · ":"")+money(e.amount),null,e);
   if(active.kind!=="bank"){const balances=new Map();for(const e of active.entries)balances.set(e.clientId,(balances.get(e.clientId)??0)+e.amount);for(const [id,value] of balances)pair(q,"יתרת לקוח: "+clientName(id),money(value));}
   const form=el("div",undefined,"pf-work-form"),direction=selectField(form,"סוג תנועה",[["in","הפקדה"],["out","משיכה"]],"in",()=>validate());
   const owner=active.kind!=="bank"&&active.ownership==="general"?selectField(form,"לקוח לתנועה",choices,"",()=>validate()):null;
   const l=el("label","סכום תנועה לדוגמה (₪)"),amount=el("input");amount.type="text";amount.inputMode="decimal";amount.maxLength=10;amount.autocomplete="off";l.append(amount);form.append(l);
   const status=el("p","","muted");status.setAttribute("role","status");
   const draft=()=>({accountId:active.id,clientId:active.kind==="bank"?null:owner?.value||active.clientId,direction:direction.value,amount:parseDemoAgorot(amount.value)});
   const move=button("סקירת תנועה",()=>{const d=draft();confirm(move,"סקירת תנועה בדמו",[["חשבון",active.label],["לקוח",clientName(d.clientId)],["סוג",direction.selectedOptions[0].textContent],["סכום",money(d.amount)]],()=>workspace.recordAccountEntry(scope,data(),d),"רישום תנועה בדמו");},"primary");
   function validate(){const d=draft(),balance=active.entries.filter(e=>active.kind==="bank"||e.clientId===d.clientId).reduce((n,e)=>n+e.amount,0);const tooMuch=d.direction==="out"&&d.amount>balance;move.disabled=d.amount===null||(active.kind!=="bank"&&!d.clientId)||tooMuch;status.textContent=tooMuch?"אין יתרה מספקת ללקוח או לחשבון הנבחר.":"";}
   amount.addEventListener("input",validate);form.append(status,move);q.append(form,button("סגירת כרטסת",()=>{accountId=null;render();}));validate();body.append(q);
  }
  const r=card("בקרה והתאמות",accountKind==="bank"?"התאמת יתרה ותנועות למקור הבנק.":"בקרת יתרה לפי חשבון, נהנה ולקוח; אין קיזוז אוטומטי מול הכנסות המשרד.");for(const [t,d] of [["תנועות","קליטה והתאמה מול אסמכתאות"],["הפקדות ומשיכות","רק לאחר הרשאה ואישור"],["דיווח","כרטסות ויתרות לתקופה"]])pair(r,t,d,future("טרם פעיל"));body.append(r);
 }
 function render(focus=false){
  cancelMotion(body);body.replaceChildren();if(!allowed())return;
  for(const [id,b] of controls){if(id===current)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");}
  root.dataset.financePage=current;glide(nav,{animate:focus});
  if(current==="overview"){
   const metrics=el("section",undefined,"pf-metrics palma-template-grid");metrics.setAttribute("aria-label","מדדים פיננסיים — מקום שמור");
   for(const [label,sub,role,metric] of [["נגבה החודש","תקבולים שהתאמתם אומתה","inflow"],["יתרת חובות","לאחר שיוך תקבולים וזיכויים","neutral","receivables"],["עבודה שטרם חויבה","רק עבודה שאושרה לחיוב","review","unbilled"],["הוצאות החודש","הוצאות שטרם סווגו בנפרד","outflow"]]){
    const item=el("div",undefined,"pf-metric palma-template-metric"),head=semanticLabel(doc,role,label,{tag:"h2",metric});item.append(head,el("strong","—","pf-value"),el("p",sub,"muted"));metrics.append(item);
   }body.append(metrics);
   const quick=card("פעולות מהירות");const actions=el("div",undefined,"pf-quick-actions");
   const primary=button("חשבונית מס/קבלה",()=>draftComposer.open("חשבונית מס/קבלה",primary),"primary");
   const request=button("חשבון עסקה",()=>draftComposer.open("בקשת תשלום",request));
   actions.append(primary,button("חיוב חדש",openCharge),request,button("כל סוגי החשבוניות והקבלות",()=>go("income")));quick.append(actions,eventChooser());body.append(quick);
   body.append(workQueue());
  }else if(current==="income"){
   const actions=card("חשבוניות וקבלות","אפשר להתחיל חשבונית עצמאית ללא חיובים מקדימים. בחר את סוג הפעולה. חשבונית מס/קבלה מופיעה ראשונה, אך נדרשת בדיקת התאמה לתשלום ולכללי המס.");
   const intents=[...DOCUMENT_CHOICES.map(x=>[x.intent,x.label,x.description]),["הצעת שכר טרחה","הצעת שכר טרחה","הסכם או הצעה ללקוח"],["תיקון מסמך","תיקון מסמך","זיכוי או תיקון בהתאם לכללים"]];
   for(const [intent,title,desc] of intents){
    const supported=FINANCE_INTENTS.includes(intent),label=supported?"פתיחת טיוטה":"המחשה";
    const trigger=button(label,()=>{if(supported)draftComposer.open(intent,trigger,{contextLabel:contextLabel()});else{composer=title;render(true);}},intent==="חשבונית מס/קבלה"?"primary":"quiet");trigger.setAttribute("aria-label",label+": "+title);pair(actions,title,desc,trigger);
   }
   if(composer){const p=card("תצוגת אשף — "+composer,"מקום שמור · לא ניתן להזין נתונים או להפיק מסמך.");for(const [t,d] of [["לקוח ותיק","טרם שויך"],["ישות מנפיקה","טרם הוגדרה"],["סכום ומטבע","—"],["מסמך מקור ואישור","טרם זמינים"]])pair(p,t,d);p.append(button("סגירת המחשה",()=>{composer=null;render(true);}));body.append(p);}
   actions.append(button("חיוב חדש",openCharge),eventChooser());body.append(actions);if(contextMatter||contextClient)body.append(workQueue());renderCharges();if(!contextMatter&&!contextClient)body.append(calculators());
  }else if(current==="expenses"){
   renderExpenses();
  }else if(current==="accounts"){
   renderAccounts();
  }else{
   const p=card("סקירת תקופה","מקום שמור לתהליכי התאמה, דיווח והעברת חומרים לרואה החשבון.");
   for(const [t,d] of [["דוחות רווחיות","מבוססים על חיובים, עבודה והוצאות שאושרו"],["התאמות ותזרים","מידע מאומת ממקורות מורשים"],["העברה לרואה החשבון","מסמכי מקור, דוחות וייצוא מורשה"],["סגירת תקופה","בקרת פריטים פתוחים ואישור"]])pair(p,t,d,future());
   body.append(p);
  }
  if(focus){motionEnter(body,"context");const target=composer&&current==="income"?body.querySelector("h2"):nav.querySelector('[aria-current="page"]');if(target){if(target.tagName==="H2")target.tabIndex=-1;target.focus({preventScroll:true});}}
 }
 host.append(root);render();return root;
}
