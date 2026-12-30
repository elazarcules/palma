// Form rules for the synthetic interest screen. Pure: no DOM and no engine import, so Node can test it.
// CALC-38: a choice that the law leaves open has no default here. It stays null until the user picks it.
// Sample rates for the preview only. The real screen must read the rate log.
const quarters=[["2025-01-01","2025-03-31","6.50","5.25"],["2025-04-01","2025-06-30","6.49","5.25"],["2025-07-01","2025-09-30","6.46","5.23"],["2025-10-01","2025-12-31","6.41","5.21"],["2026-01-01","2026-03-31","6.23","5.12"],["2026-04-01","2026-06-30","5.92","4.96"],["2026-07-01","2026-09-30","5.74","4.87"],["2026-10-01","2026-12-31","5.36","4.68"],["2027-01-01","2027-03-31","5.36","4.68","provisional"]];
const series=at=>quarters.map(q=>({from:q[0],to:q[1],value:q[at],state:q[4]??"published"}));
export const SAMPLE_RATES=Object.freeze({shekel:series(2),lateFee:series(3),lastDay:"2027-03-31"});
export const NEW_LAW="2025-01-01";
const order=(...o)=>({kind:"order",order:o});
export const ALLOCATIONS=Object.freeze([
 {id:"late-first",late:true,label:"דמי פיגורים, ריבית ואז קרן",value:order("lateFees","interest","principal")},
 {id:"late-middle",late:true,label:"ריבית, דמי פיגורים ואז קרן",value:order("interest","lateFees","principal")},
 {id:"late-last",late:true,label:"ריבית, קרן ובסוף דמי פיגורים",value:order("interest","principal","lateFees")},
 {id:"pro-rata",late:true,label:"הוצאה לפועל: חלק יחסי לדמי פיגורים, והיתר לריבית ואז לקרן",value:{kind:"late-fees-pro-rata",order:["interest","principal"]}},
 {id:"interest-first",late:false,label:"ריבית ואז קרן",value:order("interest","principal","lateFees")},
 {id:"principal-first",late:null,label:"קרן תחילה, אם כך הוסכם",value:order("principal","interest","lateFees")}
]);
export const allocationsFor=late=>ALLOCATIONS.filter(a=>a.late===null||a.late===late);
export const BASES=Object.freeze([
 {id:"last-capitalization",label:"רק מהצירוף הבא לקרן"},
 {id:"after-payments",label:"מיד אחרי התשלום"}
]);
export const emptyForm=until=>({principal:"",interestFrom:"",dueDate:"",until,lateFees:null,oldAmount:"",joins:null,payments:[],allocation:null,base:null});
export const EXAMPLES=Object.freeze({
 simple:{principal:"100,000",interestFrom:"2026-01-01",dueDate:"2026-02-01",until:"2026-12-30",lateFees:true},
 payment:{principal:"100,000",interestFrom:"2025-06-01",dueDate:"2025-07-01",until:"2026-12-30",lateFees:true,payments:[{id:"p1",date:"2026-03-15",amount:"30,000"}],allocation:"late-first",base:"last-capitalization"},
 old:{principal:"80,000",interestFrom:"2023-06-01",dueDate:"2023-06-01",until:"2026-12-30",lateFees:true,oldAmount:"12,500",joins:false}
});
// Text to integer agorot. "1,5" is ambiguous, so it is refused and not guessed.
export function parseMoney(text){
 const s=String(text??"").replace(/[₪\s\u200e\u200f]/g,"");
 if(!/^(\d{1,12}|\d{1,3}(,\d{3}){1,3})(\.\d{1,2})?$/.test(s))return null;
 const [w,f=""]=s.replaceAll(",","").split(".");
 return Number(w)*100+Number(f.padEnd(2,"0"));
}
export function money(agorot){
 const n=BigInt(agorot),w=(n/100n).toString().replace(/\B(?=(\d{3})+$)/g,","),f=n%100n;
 return w+"."+String(f).padStart(2,"0");
}
export const showDate=iso=>{const [y,m,d]=iso.split("-");return Number(d)+"."+Number(m)+"."+y;};
const isDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s??"");
export const isOld=f=>isDate(f.interestFrom)&&f.interestFrom<NEW_LAW;
export const joinIsOpen=f=>isOld(f)&&isDate(f.dueDate)&&f.dueDate<NEW_LAW;
// What the user still has to give, in screen order. Each item names the control that takes it.
export function missing(f){
 const out=[],need=(ok,field,label)=>{if(!ok)out.push({field,label});};
 need(String(f.principal).trim(),"principal","סכום החוב");
 need(isDate(f.interestFrom),"interestFrom","תחילת הריבית");
 need(isDate(f.dueDate),"dueDate","מועד הפירעון");
 need(isDate(f.until),"until","חישוב עד");
 if(isOld(f))need(String(f.oldAmount).trim(),"oldAmount","ריבית והצמדה עד סוף 2024");
 if(joinIsOpen(f))need(f.joins!==null,"joins","צירוף הריבית הישנה לקרן");
 need(f.lateFees!==null,"lateFees","דמי פיגורים");
 f.payments.forEach((p,i)=>{need(isDate(p.date),"date-"+p.id,"תאריך תשלום "+(i+1));need(String(p.amount).trim(),"amount-"+p.id,"סכום תשלום "+(i+1));});
 if(f.payments.length&&f.lateFees!==null){
  need(allocationsFor(f.lateFees).some(a=>a.id===f.allocation),"allocation","סדר חלוקת התשלום");
  if(f.lateFees)need(BASES.some(b=>b.id===f.base),"base","בסיס דמי הפיגורים אחרי תשלום");
 }
 return out;
}
export function errors(f){
 const out=[],bad=(field,text)=>out.push({field,text}),amount=(v,field,zero)=>{
  if(!String(v).trim())return;const n=parseMoney(v);
  if(n===null)bad(field,"צריך להזין סכום, למשל 12,500.50");else if(n===0&&!zero)bad(field,"הסכום צריך להיות גדול מאפס");
 };
 amount(f.principal,"principal");if(isOld(f))amount(f.oldAmount,"oldAmount",true);
 for(const p of f.payments)amount(p.amount,"amount-"+p.id);
 if(isDate(f.interestFrom)&&isDate(f.dueDate)&&f.dueDate<f.interestFrom)bad("dueDate","מועד הפירעון לא יכול להיות לפני תחילת הריבית");
 if(isDate(f.until)){
  if(f.until<NEW_LAW)bad("until","המחשבון מחשב רק תקופות מ־1.1.2025");
  else if(isDate(f.interestFrom)&&f.until<f.interestFrom)bad("until","תאריך הסיום לא יכול להיות לפני תחילת הריבית");
  else if(f.until>"2027-04-01")bad("until","אין שיעורים לדוגמה אחרי 31.3.2027");
 }
 for(const p of f.payments){
  if(!isDate(p.date))continue;
  if(isOld(f)&&p.date<NEW_LAW)bad("date-"+p.id,"תשלום לפני 1.1.2025 צריך להיכלל כבר בסכומי החוב הישן");
  else if(isDate(f.interestFrom)&&p.date<f.interestFrom)bad("date-"+p.id,"התשלום מוקדם מתחילת הריבית");
  else if(isDate(f.until)&&p.date>f.until)bad("date-"+p.id,"התשלום מאוחר מתאריך הסיום");
 }
 return out;
}
export function toInput(f){
 const pays=f.payments.length>0;
 return{principal:parseMoney(f.principal),interestFrom:f.interestFrom,dueDate:f.dueDate,until:f.until,lateFees:f.lateFees,shekelRates:SAMPLE_RATES.shekel,lateFeeRates:SAMPLE_RATES.lateFee,
  payments:f.payments.map(p=>({id:p.id,date:p.date,amount:parseMoney(p.amount)})),
  ...(pays?{allocation:ALLOCATIONS.find(a=>a.id===f.allocation).value}:{}),...(pays&&f.lateFees?{lateFeeBase:f.base}:{}),
  ...(isOld(f)?{opening:{oldLawAmount:parseMoney(f.oldAmount),joinsPrincipal:joinIsOpen(f)?f.joins:true}}:{})};
}
// How much each open choice moves the total, with every other choice kept as it is.
export function alternatives(f,calculate){
 const total=change=>{const r=calculate(toInput({...f,...change}));return r.ok?r.balance.total:null;},out=[];
 const add=(title,options)=>out.push({title,options:options.map(o=>({...o,total:total(o.change)}))});
 if(joinIsOpen(f))add("הריבית הישנה ב־1.1.2025",[{label:"נשארת בנפרד",on:!f.joins,change:{joins:false}},{label:"מצטרפת לקרן",on:f.joins,change:{joins:true}}]);
 if(f.payments.length){
  add("סדר חלוקת התשלום",allocationsFor(f.lateFees).map(a=>({label:a.label,on:a.id===f.allocation,change:{allocation:a.id}})));
  if(f.lateFees)add("מתי תשלום מקטין את בסיס דמי הפיגורים",BASES.map(b=>({label:b.label,on:b.id===f.base,change:{base:b.id}})));
 }
 return out;
}
// Display only: one stretch of daily interest, rounded for the table. The engine rounds when it posts.
export function stretch({base,days,rate}){
 const [w,d=""]=rate.split("."),micro=BigInt(w)*1000000n+BigInt(d.padEnd(6,"0")),div=365n*100n*1000000n;
 return Number((2n*BigInt(base)*BigInt(days)*micro+div)/(2n*div));
}
export function steps(r){
 return r.events.map(e=>{
  if(e.type==="accrual")return{kind:"accrual",date:e.date,title:"ריבית יומית",detail:showDate(e.date)+" עד "+showDate(e.to)+" · "+(e.days===1?"יום אחד":e.days+" ימים")+" · "+e.rate+"% על "+money(e.base)+" ₪",amount:stretch(e)};
  if(e.type==="late-fee")return{kind:e.type,date:e.date,title:"דמי פיגורים",detail:"רבע מ־"+e.rate+"% על "+money(e.base)+" ₪",amount:e.amount};
  if(e.type==="join")return{kind:e.type,date:e.date,title:"צירוף ריבית לקרן",detail:"הקרן מעכשיו: "+money(e.principal)+" ₪",amount:e.amount};
  if(e.type==="opening")return{kind:e.type,date:e.date,title:"ריבית והצמדה לפי החוק הישן",detail:e.joined?"הצטרפה לקרן":"נשמרת בנפרד מהקרן",amount:e.amount};
  const parts=[["דמי פיגורים",e.lateFees],["ריבית",e.interest],["קרן",e.principal],["עודף",e.overpaid]].filter(x=>x[1]>0).map(x=>x[0]+" "+money(x[1])+" ₪");
  return{kind:"payment",date:e.date,title:"תשלום",detail:parts.join(" · "),amount:e.amount};
 });
}
export function summary(f,r){
 const b=r.balance,line=(k,v)=>k+": "+money(v)+" ₪";
 return["חישוב לדוגמה בלבד, לא לשימוש משפטי","חוב של "+money(parseMoney(f.principal))+" ₪, ריבית מ־"+showDate(f.interestFrom)+", פירעון "+showDate(f.dueDate)+", חישוב עד "+showDate(f.until),
  line("קרן",b.principal),line("ריבית שטרם צורפה",b.interest),...(b.oldLawInterest?[line("ריבית והצמדה עד סוף 2024",b.oldLawInterest)]:[]),...(f.lateFees?[line("דמי פיגורים",b.lateFees)]:["ללא דמי פיגורים"]),line("סך הכול",b.total),
  ...(f.payments.length?["סדר חלוקת התשלום: "+ALLOCATIONS.find(a=>a.id===f.allocation).label]:[]),...(r.final?[]:["תוצאה זמנית: חלק מהשיעורים עוד לא פורסמו"])].join("\n");
}
