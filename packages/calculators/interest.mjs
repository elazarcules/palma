import {ENGINE,fail,formatDay,freeze,isAgorot,isId,parseDay} from "./exact.mjs";
// CALC-01, 33, 34, 38. Shekel interest and late fees under the Interest and Linkage Law as
// amended from 1 January 2025. Pure: the caller supplies the rates that the log returned.
// Law sources and every open reading are in docs/CALCULATORS.md. Choices that the law leaves
// open are required inputs, never silent defaults.
const NEW_LAW=parseDay("2025-01-01"),MAX_DAYS=36525,YEAR=365n,MICRO=1000000n;
const half=(n,d)=>(2n*n+d)/(2n*d); // positive values, half up
export function addMonths(day,n){
 const d=new Date(day*86400000),y=d.getUTCFullYear(),m=d.getUTCMonth()+n;
 const last=new Date(Date.UTC(y,m+1,0)).getUTCDate();
 return Date.UTC(y,m,Math.min(d.getUTCDate(),last))/86400000;
}
function readRates(list,name){
 if(!Array.isArray(list)||!list.length||list.length>1000)return{error:fail("invalid-rates",name)};
 const out=[];
 for(const r of list){
  const from=parseDay(r?.from),to=parseDay(r?.to);
  if(from===null||to===null||to<from||!["published","provisional","missing"].includes(r.state))return{error:fail("invalid-rates",name)};
  if(r.state!=="missing"&&(typeof r.value!=="string"||!/^\d{1,3}(\.\d{1,6})?$/.test(r.value)))return{error:fail("invalid-rates",name)};
  if(out.length&&from<=out.at(-1).to)return{error:fail("invalid-rates",name)};
  const [w,f=""]=(r.value??"0").split(".");
  out.push({from,to,state:r.state,value:r.value??null,micro:BigInt(w)*MICRO+BigInt(f.padEnd(6,"0"))});
 }
 return{rates:out};
}
const rateOn=(rates,day)=>{const r=rates.find(x=>day>=x.from&&day<=x.to);return r&&r.state!=="missing"?r:null;};
const PARTS=["lateFees","interest","principal"];
function readAllocation(a){
 if(!a||!["order","late-fees-pro-rata"].includes(a.kind)||!Array.isArray(a.order))return null;
 const need=a.kind==="order"?PARTS:PARTS.slice(1);
 return a.order.length===need.length&&need.every(p=>a.order.includes(p))?{kind:a.kind,order:[...a.order]}:null;
}
export function shekelInterest({principal,interestFrom,dueDate,until,lateFees,shekelRates,lateFeeRates,payments=[],allocation,lateFeeBase,opening}={}){
 if(!isAgorot(principal)||principal===0)return fail("invalid-principal","principal");
 const due=parseDay(dueDate),end=parseDay(until);
 if(due===null)return fail("invalid-date","dueDate");
 if(end===null)return fail("invalid-date","until");
 let start=parseDay(interestFrom);
 if(start===null)return fail("invalid-date","interestFrom");
 if(start>due)return fail("interest-after-due-date","interestFrom");
 if(end<start||end<NEW_LAW)return fail("end-before-start","until");
 if(typeof lateFees!=="boolean")return fail("choice-required","lateFees");
 let capital=BigInt(principal),openingInterest=0n;
 const old=start<NEW_LAW;
 if(old){
  // Section 117: the old law runs until 31 December 2024 and is not computed here.
  if(!opening||!isAgorot(opening.oldLawAmount))return fail("old-law-amount-required","opening");
  if(due<NEW_LAW&&typeof opening.joinsPrincipal!=="boolean")return fail("choice-required","opening.joinsPrincipal");
  if(due>=NEW_LAW&&opening.joinsPrincipal===false)return fail("law-joins-old-interest","opening.joinsPrincipal");
  openingInterest=BigInt(opening.oldLawAmount);start=NEW_LAW;
 }else if(opening!==undefined)return fail("opening-not-allowed","opening");
 if(end-start>MAX_DAYS)return fail("span-too-long","until");
 const sr=readRates(shekelRates,"shekelRates");if(sr.error)return sr.error;
 const lr=lateFees?readRates(lateFeeRates,"lateFeeRates"):{rates:[]};if(lr.error)return lr.error;
 if(!Array.isArray(payments)||payments.length>1000)return fail("invalid-payments","payments");
 const paid=[],ids=new Set();
 for(const p of payments){
  const day=parseDay(p?.date);
  if(!isId(p?.id)||ids.has(p.id)||day===null||!isAgorot(p.amount)||p.amount===0)return fail("invalid-payments",p?.id??"payments");
  if(day<start||day>end)return fail("payment-outside-period",p.id);
  ids.add(p.id);paid.push({id:p.id,day,amount:BigInt(p.amount)});
 }
 paid.sort((a,b)=>a.day-b.day); // stable: the listed order decides within one day
 const split=paid.length?readAllocation(allocation):null;
 if(paid.length&&!split)return fail("choice-required","allocation");
 if(paid.length&&lateFees&&!["last-capitalization","after-payments"].includes(lateFeeBase))return fail("choice-required","lateFeeBase");

 const lateFrom=Math.max(due,NEW_LAW),events=[],warnings=[],provisional=[];
 let separate=0n;
 if(old){
  if(due>=NEW_LAW||opening.joinsPrincipal){capital+=openingInterest;}else separate=openingInterest;
  events.push({date:formatDay(start),type:"opening",amount:Number(openingInterest),joined:separate===0n});
 }
 // interest: accrued and not yet joined. late: never joined (section 5a(d)).
 let interest=0n,late=0n,feeBase=capital,pending=0n,mark=start,anchor=start,round=1,feeNo=1,over=0n;
 const segment=(to)=>{
  // Interest is due for each day from the start up to, and not including, the end day.
  let day=mark;
  while(day<to){
   const r=rateOn(sr.rates,day);if(!r)return fail("missing-rate",formatDay(day));
   const stop=Math.min(to,r.to+1),n=BigInt(stop-day);
   if(r.state==="provisional")provisional.push({kind:"shekel",from:formatDay(day),to:formatDay(stop-1)});
   if(capital>0n)events.push({date:formatDay(day),type:"accrual",to:formatDay(stop-1),days:stop-day,rate:r.value,base:Number(capital)});
   pending+=capital*n*r.micro;day=stop;
  }
  mark=to;return null;
 };
 // Round once, when an amount is posted: joined to the principal, met by a payment, or reported.
 const post=()=>{const v=half(pending,YEAR*100n*MICRO);pending=0n;interest+=v;return v;};
 let i=0;
 for(;;){
  const cap=start<due&&anchor<lateFrom&&lateFrom<=addMonths(anchor,12*round)?lateFrom:addMonths(anchor,12*round);
  const fee=lateFees?addMonths(lateFrom,3*feeNo):Infinity;
  const next=Math.min(cap,fee,i<paid.length?paid[i].day:Infinity,end);
  const bad=segment(next);if(bad)return bad;
  if(next===fee){
   // The fee belongs to the three months that ended: use their last day's rate, before joining.
   const r=rateOn(lr.rates,fee-1);if(!r)return fail("missing-rate",formatDay(fee-1));
   if(r.state==="provisional")provisional.push({kind:"late-fee",from:formatDay(fee-1),to:formatDay(fee-1)});
   const base=lateFeeBase==="after-payments"?(capital<feeBase?capital:feeBase):(capital>0n?feeBase:0n);
   const v=half(base*r.micro,4n*100n*MICRO);late+=v;feeNo++;
   if(base>0n)events.push({date:formatDay(fee),type:"late-fee",rate:r.value,base:Number(base),amount:Number(v)});
  }
  if(next===cap){
   post();const v=interest;capital+=v;interest=0n;feeBase=capital;
   events.push({date:formatDay(cap),type:"join",amount:Number(v),principal:Number(capital)});
   if(cap===lateFrom&&anchor<lateFrom){anchor=lateFrom;round=1;}else round++;
  }
  while(i<paid.length&&paid[i].day===next){
   const p=paid[i++];post();
   const have={lateFees:late,interest:interest+separate,principal:capital},total=late+interest+separate+capital,use=p.amount>total?total:p.amount;
   const take={lateFees:0n,interest:0n,principal:0n};let left=use;
   if(split.kind==="late-fees-pro-rata"&&total>0n){take.lateFees=half(use*late,total);if(take.lateFees>late)take.lateFees=late;left-=take.lateFees;}
   for(const k of split.order){const t=left<have[k]?left:have[k];take[k]+=t;left-=t;}
   if(left>0n){take.lateFees+=left;left=0n;}
   late-=take.lateFees;capital-=take.principal;
   const fromSeparate=take.interest<separate?take.interest:separate;separate-=fromSeparate;interest-=take.interest-fromSeparate;
   over+=p.amount-use;
   events.push({date:formatDay(p.day),type:"payment",id:p.id,amount:Number(p.amount),lateFees:Number(take.lateFees),interest:Number(take.interest),principal:Number(take.principal),overpaid:Number(p.amount-use),principalLeft:Number(capital)});
  }
  if(next===end)break;
 }
 post();
 if(provisional.length)warnings.push("provisional-rate");
 if(over>0n)warnings.push("overpaid");
 const total=capital+interest+separate+late;
 if(total>BigInt(Number.MAX_SAFE_INTEGER))return fail("amount-too-large","principal");
 return freeze({ok:true,engine:ENGINE,kind:"shekel-interest",currency:"ILS",law:"interest-and-linkage-2025",from:formatDay(start),dueDate,until,
  final:provisional.length===0,warnings,provisional,balance:{principal:Number(capital),interest:Number(interest),oldLawInterest:Number(separate),lateFees:Number(late),total:Number(total)},overpaid:Number(over),events});
}
