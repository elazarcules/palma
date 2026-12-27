// Synthetic, workspace-owned working records only. No issuance, transfer,
// tax, banking or provider operation. Integer agorot are the canonical amount.
export const CHARGE_STATES=Object.freeze({draft:"טיוטה",review:"בבחינה",approved:"מאושר לחיוב",requested:"שויך לחשבון עסקה",billed:"חויב בדמו"});
export const DOCUMENT_CHOICES=Object.freeze([
 {intent:"חשבונית מס/קבלה",label:"חשבונית מס/קבלה",description:"חשבונית ותיעוד תשלום שהתקבל, כאשר מותר להפיק את שניהם יחד."},
 {intent:"קבלה",label:"קבלה",description:"תיעוד תשלום שהתקבל, לרבות עבור חשבונית קיימת."},
 {intent:"הכנת חשבונית",label:"חשבונית מס",description:"תיעוד העסקה לצורכי מס, ללא אישור קבלת תשלום."},
 {intent:"בקשת תשלום",label:"חשבון עסקה / דרישת תשלום",description:"פירוט סכום לתשלום, ללא תיעוד תקבול."}
].map(Object.freeze));
export function createFinanceWorkspace(){
 const stores=new Map(),revisions=new Map();let counter=0,revision=0;
 const touch=scope=>revisions.set(scope,++revision);
 function state(scope,data){if(typeof scope!=="string"||!scope)throw TypeError("Scope required");if(!stores.has(scope)){
  const clients=data.people.filter(p=>p.kind==="client"),client=clients[0],matter=data.matters.find(m=>m.clientIds?.includes(client?.id));
  const second=clients[1],other=data.matters.find(m=>m.clientIds?.includes(second?.id));
  const charge=(id,title,amount,status,c=client,m=matter)=>({id,title,amount,status,clientId:c.id,matterId:m?.id??null,origin:"fixture"});
  stores.set(scope,{charges:client?[charge("c1","סקירת הסכם",120000,"approved"),charge("c2","פגישת ייעוץ",80000,"approved"),charge("c3","רישום שעות",45000,"draft"),charge("c4","הכנת טיוטה",60000,"review"),...(second?[charge("c5","ייעוץ נוסף",50000,"approved",second,other)]:[])]:[],groups:[],expenses:[],accounts:[
   {id:"bank",kind:"bank",ownership:"general",label:"עו״ש משרד (דמה)",clientId:null,entries:[{label:"יתרת פתיחה",amount:2500000},{label:"הוצאת משרד",amount:-120000}]},
   {id:"trust-general",kind:"trust",ownership:"general",label:"נאמנות כללית (דמה)",clientId:null,entries:client?[{label:"הפקדה סינתטית",amount:4000000,clientId:client.id}]:[]},
   {id:"deposit-general",kind:"deposit",ownership:"general",label:"פיקדונות כלליים (דמה)",clientId:null,entries:client?[{label:"פיקדון סינתטי",amount:150000,clientId:client.id}]:[]},
   ...(client?[{id:"trust-private",kind:"trust",ownership:"private",label:"נאמנות ייעודית (דמה)",clientId:client.id,entries:[{label:"הפקדה סינתטית",amount:2000000,clientId:client.id}]},{id:"deposit-private",kind:"deposit",ownership:"private",label:"פיקדון ייעודי (דמה)",clientId:client.id,entries:[{label:"הפקדה סינתטית",amount:100000,clientId:client.id}]}]:[])
  ]});for(const a of stores.get(scope).accounts){a.origin="fixture";a.entries.forEach((e,i)=>{e.id=a.id+"-seed-"+(i+1);e.origin="fixture";});}touch(scope);}return stores.get(scope);}
 const copy=v=>structuredClone(v);
 function openRequest(s,g){return !!g&&g.type==="request"&&g.status==="open"&&g.ids.length>0&&g.ids.every(id=>s.charges.some(c=>c.id===id&&c.clientId===g.clientId&&c.groupId===g.id&&c.status==="requested"));}
 function plan(scope,data,ids,type){const s=state(scope,data);if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||!["request","invoice"].includes(type))return null;const rows=ids.map(id=>s.charges.find(c=>c.id===id));if(rows.some(c=>!c||c.status!=="approved")||rows.some(c=>c.clientId!==rows[0].clientId))return null;if(!data.people.some(p=>p.id===rows[0].clientId&&p.kind==="client"))return null;return {ids:[...ids],type,clientId:rows[0].clientId,amount:rows.reduce((n,c)=>n+c.amount,0)};}
 return Object.freeze({
  read:(scope,data)=>copy(state(scope,data)),
  revision(scope,data){state(scope,data);return revisions.get(scope);},
  addCharge(scope,data,{kind,clientId,matterId=null,amount}={}){
   const labels={time:"שעות עבודה",fee:"שכר טרחה",hearing:"דיון",expense:"הוצאה לחיוב"};
   if(!Object.hasOwn(labels,kind)||!Number.isSafeInteger(amount)||amount<=0||!data.people.some(p=>p.id===clientId&&p.kind==="client")||(matterId&&!data.matters.some(m=>m.id===matterId&&m.clientIds.includes(clientId))))return null;
   const charge={id:"demo-charge-"+(++counter),title:labels[kind]+" (דמה)",kind,amount,status:"draft",clientId,matterId,origin:"local-draft"};state(scope,data).charges.unshift(charge);touch(scope);return copy(charge);
  },
  transition(scope,data,id,next){const c=state(scope,data).charges.find(x=>x.id===id);if(!c||!({draft:["review"],review:["draft","approved"],approved:["review"]}[c.status]??[]).includes(next))return false;c.status=next;touch(scope);return true;},
  preview:(scope,data,ids,type)=>plan(scope,data,ids,type),
  group(scope,data,ids,type){const p=plan(scope,data,ids,type);if(!p)return null;const s=state(scope,data),g={...p,id:"demo-group-"+(++counter),status:type==="request"?"open":"simulated",origin:"charge-group"};s.groups.unshift(g);for(const c of s.charges)if(ids.includes(c.id)){c.status=type==="request"?"requested":"billed";c.groupId=g.id;}touch(scope);return copy(g);},
  closeRequest(scope,data,id){const s=state(scope,data),g=s.groups.find(x=>x.id===id);if(!openRequest(s,g))return false;g.status="closed";const invoice={...g,id:"demo-group-"+(++counter),type:"invoice",status:"simulated",source:g.id,origin:"request-conversion"};s.groups.unshift(invoice);for(const c of s.charges)if(g.ids.includes(c.id)){c.status="billed";c.groupId=invoice.id;}touch(scope);return true;},
  cancelRequest(scope,data,id){const s=state(scope,data),g=s.groups.find(x=>x.id===id);if(!openRequest(s,g))return false;g.status="cancelled";for(const c of s.charges)if(g.ids.includes(c.id)){c.status="approved";delete c.groupId;}touch(scope);return true;},
  addExpense(scope,data,{kind,clientId=null,matterId=null,amount}={}){if(!["office","client"].includes(kind)||!Number.isSafeInteger(amount)||amount<=0)return null;if(kind==="office"&&(clientId||matterId))return null;if(kind==="client"&&(!data.people.some(p=>p.id===clientId&&p.kind==="client")||(matterId&&!data.matters.some(m=>m.id===matterId&&m.clientIds.includes(clientId)))))return null;const row={id:"demo-expense-"+(++counter),kind,clientId,matterId,amount,status:"draft",origin:"local-draft"};state(scope,data).expenses.unshift(row);touch(scope);return copy(row);},
  addAccount(scope,data,{kind,ownership,clientId=null}={}){
   if(!["bank","trust","deposit"].includes(kind)||!["general","private"].includes(ownership))return null;
   if(kind==="bank"&&(ownership!=="general"||clientId))return null;
   if(ownership==="private"&&(!clientId||!data.people.some(p=>p.id===clientId&&p.kind==="client")))return null;
   if(ownership==="general"&&clientId)return null;
   const n=++counter,labels={bank:"חשבון בנק",trust:"נאמנות",deposit:"פיקדון"};
   const account={id:"demo-account-"+n,kind,ownership,clientId,label:labels[kind]+" "+(ownership==="general"?"כללי":"ייעודי")+" "+n+" (דמה)",entries:[],origin:"local-draft"};
   state(scope,data).accounts.push(account);touch(scope);return copy(account);
  },
  recordAccountEntry(scope,data,{accountId,clientId=null,direction,amount}={}){
   if(!["in","out"].includes(direction)||!Number.isSafeInteger(amount)||amount<=0)return null;
   const a=state(scope,data).accounts.find(x=>x.id===accountId);if(!a)return null;
   if(a.kind==="bank"&&clientId)return null;
   if(a.kind!=="bank"&&(!clientId||!data.people.some(p=>p.id===clientId&&p.kind==="client")||(a.ownership==="private"&&clientId!==a.clientId)))return null;
   const balance=a.entries.filter(e=>a.kind==="bank"||(e.clientId??null)===clientId).reduce((n,e)=>n+e.amount,0);
   if(direction==="out"&&balance<amount||direction==="in"&&!Number.isSafeInteger(balance+amount))return null;
   const entry={id:"demo-entry-"+(++counter),label:direction==="in"?"הפקדה בדמו":"משיכה בדמו",amount:direction==="in"?amount:-amount,clientId,status:"unmatched",origin:"local-draft"};
   a.entries.push(entry);touch(scope);return copy(entry);
  },
  reset:scope=>{stores.delete(scope);touch(scope);}
 });
}

// A work queue describes only records actually present. It is not a statutory
// report, an overdue calculation, or evidence of bank reconciliation.
export function financeWorkQueue(state,{clientId=null,matterId=null}={}){
 const visible=r=>(!clientId||r.clientId===clientId)&&(!matterId||r.matterId===matterId);
 const out=[];
 for(const c of state.charges.filter(visible))if(["draft","review"].includes(c.status))out.push({id:c.id,kind:"charge",title:c.title,reason:c.status==="draft"?"טיוטה להשלמה":"ממתין לאישור לחיוב",tab:"income",filter:c.status});
 for(const e of state.expenses.filter(visible))if(e.status==="draft")out.push({id:e.id,kind:"expense",title:"הוצאה בדמו",reason:"טיוטה שטרם נרשמה בספרים",tab:"expenses"});
 // Account records and aggregate account information never appear in contextual views.
 if(!clientId&&!matterId)for(const a of state.accounts)for(const e of a.entries)if(e.status==="unmatched")out.push({id:e.id,kind:"account",title:a.label,reason:"תנועה טרם הותאמה למקור חיצוני",tab:"accounts",accountId:a.id,accountKind:a.kind});
 return out;
}
export function financeProvenance(record){
 const labels={fixture:"נתון שהוכן מראש בדמו","local-draft":"נוצר בסביבת ההתנסות","charge-group":"ריכוז חיובים בדמו","request-conversion":"המרת חשבון עסקה בדמו"};
 return {origin:Object.hasOwn(labels,record?.origin)?labels[record.origin]:"מקור לא ידוע",id:typeof record?.id==="string"?record.id:null,source:typeof record?.source==="string"?record.source:null,sourceCount:Array.isArray(record?.ids)?record.ids.length:null};
}
