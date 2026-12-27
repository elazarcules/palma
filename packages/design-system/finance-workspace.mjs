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
 const stores=new Map();let counter=0;
 function state(scope,data){if(typeof scope!=="string"||!scope)throw TypeError("Scope required");if(!stores.has(scope)){
  const clients=data.people.filter(p=>p.kind==="client"),client=clients[0],matter=data.matters.find(m=>m.clientIds?.includes(client?.id));
  const second=clients[1],other=data.matters.find(m=>m.clientIds?.includes(second?.id));
  const charge=(id,title,amount,status,c=client,m=matter)=>({id,title,amount,status,clientId:c.id,matterId:m?.id??null});
  stores.set(scope,{charges:client?[charge("c1","סקירת הסכם",120000,"approved"),charge("c2","פגישת ייעוץ",80000,"approved"),charge("c3","רישום שעות",45000,"draft"),charge("c4","הכנת טיוטה",60000,"review"),...(second?[charge("c5","ייעוץ נוסף",50000,"approved",second,other)]:[])]:[],groups:[],expenses:[],accounts:[
   {id:"bank",kind:"bank",ownership:"general",label:"עו״ש משרד (דמה)",clientId:null,entries:[{label:"יתרת פתיחה",amount:2500000},{label:"הוצאת משרד",amount:-120000}]},
   {id:"trust-general",kind:"trust",ownership:"general",label:"נאמנות כללית (דמה)",clientId:null,entries:client?[{label:"הפקדה סינתטית",amount:4000000,clientId:client.id}]:[]},
   {id:"deposit-general",kind:"deposit",ownership:"general",label:"פיקדונות כלליים (דמה)",clientId:null,entries:client?[{label:"פיקדון סינתטי",amount:150000,clientId:client.id}]:[]},
   ...(client?[{id:"trust-private",kind:"trust",ownership:"private",label:"נאמנות ייעודית (דמה)",clientId:client.id,entries:[{label:"הפקדה סינתטית",amount:2000000,clientId:client.id}]},{id:"deposit-private",kind:"deposit",ownership:"private",label:"פיקדון ייעודי (דמה)",clientId:client.id,entries:[{label:"הפקדה סינתטית",amount:100000,clientId:client.id}]}]:[])
  ]});}return stores.get(scope);}
 const copy=v=>structuredClone(v);
 function plan(scope,data,ids,type){const s=state(scope,data);if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||!["request","invoice"].includes(type))return null;const rows=ids.map(id=>s.charges.find(c=>c.id===id));if(rows.some(c=>!c||c.status!=="approved")||rows.some(c=>c.clientId!==rows[0].clientId))return null;if(!data.people.some(p=>p.id===rows[0].clientId&&p.kind==="client"))return null;return {ids:[...ids],type,clientId:rows[0].clientId,amount:rows.reduce((n,c)=>n+c.amount,0)};}
 return Object.freeze({
  read:(scope,data)=>copy(state(scope,data)),
  addCharge(scope,data,{kind,clientId,matterId=null,amount}={}){
   const labels={time:"שעות עבודה",fee:"שכר טרחה",hearing:"דיון",expense:"הוצאה לחיוב"};
   if(!Object.hasOwn(labels,kind)||!Number.isSafeInteger(amount)||amount<=0||!data.people.some(p=>p.id===clientId&&p.kind==="client")||(matterId&&!data.matters.some(m=>m.id===matterId&&m.clientIds.includes(clientId))))return null;
   const charge={id:"demo-charge-"+(++counter),title:labels[kind]+" (דמה)",kind,amount,status:"draft",clientId,matterId};state(scope,data).charges.unshift(charge);return copy(charge);
  },
  transition(scope,data,id,next){const c=state(scope,data).charges.find(x=>x.id===id);if(!c||!({draft:["review"],review:["draft","approved"],approved:["review"]}[c.status]??[]).includes(next))return false;c.status=next;return true;},
  preview:(scope,data,ids,type)=>plan(scope,data,ids,type),
  group(scope,data,ids,type){const p=plan(scope,data,ids,type);if(!p)return null;const s=state(scope,data),g={...p,id:"demo-group-"+(++counter),status:type==="request"?"open":"simulated"};s.groups.unshift(g);for(const c of s.charges)if(ids.includes(c.id))c.status=type==="request"?"requested":"billed";return copy(g);},
  closeRequest(scope,data,id){const s=state(scope,data),g=s.groups.find(x=>x.id===id);if(!g||g.type!=="request"||g.status!=="open"||!g.ids.every(id=>s.charges.some(c=>c.id===id&&c.status==="requested")))return false;g.status="closed";s.groups.unshift({...g,id:"demo-group-"+(++counter),type:"invoice",status:"simulated",source:g.id});for(const c of s.charges)if(g.ids.includes(c.id))c.status="billed";return true;},
  addExpense(scope,data,{kind,clientId=null,matterId=null,amount}={}){if(!["office","client"].includes(kind)||!Number.isSafeInteger(amount)||amount<=0)return null;if(kind==="office"&&(clientId||matterId))return null;if(kind==="client"&&(!data.people.some(p=>p.id===clientId&&p.kind==="client")||(matterId&&!data.matters.some(m=>m.id===matterId&&m.clientIds.includes(clientId)))))return null;const row={id:"demo-expense-"+(++counter),kind,clientId,matterId,amount,status:"draft"};state(scope,data).expenses.unshift(row);return copy(row);},
  addAccount(scope,data,{kind,ownership,clientId=null}={}){
   if(!["bank","trust","deposit"].includes(kind)||!["general","private"].includes(ownership))return null;
   if(kind==="bank"&&(ownership!=="general"||clientId))return null;
   if(ownership==="private"&&(!clientId||!data.people.some(p=>p.id===clientId&&p.kind==="client")))return null;
   if(ownership==="general"&&clientId)return null;
   const n=++counter,labels={bank:"חשבון בנק",trust:"נאמנות",deposit:"פיקדון"};
   const account={id:"demo-account-"+n,kind,ownership,clientId,label:labels[kind]+" "+(ownership==="general"?"כללי":"ייעודי")+" "+n+" (דמה)",entries:[]};
   state(scope,data).accounts.push(account);return copy(account);
  },
  recordAccountEntry(scope,data,{accountId,clientId=null,direction,amount}={}){
   if(!["in","out"].includes(direction)||!Number.isSafeInteger(amount)||amount<=0)return null;
   const a=state(scope,data).accounts.find(x=>x.id===accountId);if(!a)return null;
   if(a.kind==="bank"&&clientId)return null;
   if(a.kind!=="bank"&&(!clientId||!data.people.some(p=>p.id===clientId&&p.kind==="client")||(a.ownership==="private"&&clientId!==a.clientId)))return null;
   const balance=a.entries.filter(e=>a.kind==="bank"||(e.clientId??null)===clientId).reduce((n,e)=>n+e.amount,0);
   if(direction==="out"&&balance<amount||direction==="in"&&!Number.isSafeInteger(balance+amount))return null;
   const entry={id:"demo-entry-"+(++counter),label:direction==="in"?"הפקדה בדמו":"משיכה בדמו",amount:direction==="in"?amount:-amount,clientId,status:"unmatched"};
   a.entries.push(entry);return copy(entry);
  },
  reset:scope=>stores.delete(scope)
 });
}
