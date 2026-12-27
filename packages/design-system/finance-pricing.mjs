// @palma-gap finance.rate-cards
// @palma-gap finance.fee-agreements
// Pure synthetic reference. No contract acceptance, statutory tariff, tax or posting.
const validId=v=>typeof v==="string"&&/^[a-zA-Z0-9_.-]{1,80}$/.test(v);
const integer=(v,max=1000000000000)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const positive=(v,max)=>integer(v,max)&&v>0;
const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const fail=reason=>Object.freeze({ok:false,reason,mode:"synthetic-only"});
const rounded=(n,d)=>{const a=BigInt(n),b=BigInt(d),r=(a+b/2n)/b;if(r>BigInt(Number.MAX_SAFE_INTEGER))throw RangeError("Amount overflow");return Number(r);};
const levels=["agreement","matter","client","activity","person","role","default"];
// An agreement must explicitly authorize the candidate rate card and fallback levels.
export function resolveDemoRate(rows,ctx){
 if(!Array.isArray(rows)||!ctx||!validId(ctx.entity)||!validId(ctx.agreement)||!validId(ctx.card)||!date(ctx.on)||ctx.currency!=="ILS"||!Array.isArray(ctx.allowedLevels)||!ctx.allowedLevels.length||new Set(ctx.allowedLevels).size!==ctx.allowedLevels.length||ctx.allowedLevels.some(x=>!levels.includes(x)))return fail("invalid-context");
 if(ctx.regime!=="ordinary-synthetic")return fail("regulatory-review");
 if(rows.some(r=>!r||!validId(r.id)||!validId(r.entity)||!validId(r.card)||!levels.includes(r.level)||!validId(r.key)||!date(r.from)||(r.until!==null&&(!date(r.until)||r.until<=r.from))||!positive(r.rate)||!positive(r.version,1000000)||r.currency!=="ILS"))return fail("invalid-rate");
 const keys={agreement:ctx.agreement,matter:ctx.matter,client:ctx.client,activity:ctx.activity,person:ctx.person,role:ctx.role,default:ctx.card};
 for(const level of levels.filter(l=>ctx.allowedLevels.includes(l))){
  const matches=rows.filter(r=>r.entity===ctx.entity&&r.card===ctx.card&&r.level===level&&r.key===keys[level]&&r.from<=ctx.on&&(r.until===null||ctx.on<r.until));
  if(matches.length>1)return fail("ambiguous-rate");
  if(matches.length===1){const r=matches[0];return Object.freeze({ok:true,mode:"synthetic-only",id:r.id,version:r.version,rate:r.rate,currency:r.currency,level,serviceDate:ctx.on});}
 }
 return fail("missing-rate");
}
export function hourlyDemo({minutes,rate,unit=1,rounding="nearest"}={}){
 if(!integer(minutes,100000)||!positive(rate)||![1,6,15,30,60].includes(unit)||!["up","down","nearest"].includes(rounding))return fail("invalid-hourly");
 const blocks=rounding==="up"?Math.ceil(minutes/unit):rounding==="down"?Math.floor(minutes/unit):Math.floor((minutes*2+unit)/(2*unit));
 const billableMinutes=blocks*unit;
 return Object.freeze({ok:true,mode:"synthetic-only",actualMinutes:minutes,billableMinutes,rate,unit,rounding,amount:rounded(BigInt(billableMinutes)*BigInt(rate),60)});
}
// Components explicitly consume distinct source IDs. Hypothetical success only;
// real and regulated cases are blocked, not presumed compliant.
export function previewDemoAgreement({regime,components,cap=null}={}){
 if(regime!=="ordinary-synthetic")return fail("regulatory-review");
 if(!Array.isArray(components)||components.length<1||components.length>12||(cap!==null&&!integer(cap)))return fail("invalid-agreement");
 const seen=new Set(),ids=new Set(),lines=[];
 for(const c of components){
  if(!c||!validId(c.id)||ids.has(c.id)||!Array.isArray(c.sources)||c.sources.some(s=>!validId(s))||new Set(c.sources).size!==c.sources.length||c.sources.some(s=>seen.has(s)))return fail("duplicate-or-invalid-source");
  ids.add(c.id);c.sources.forEach(s=>seen.add(s));
  let amount,detail=null;
  if(c.kind==="hourly"){if(!c.sources.length)return fail("missing-source");detail=hourlyDemo(c);if(!detail.ok)return detail;amount=detail.amount;}
  else if(c.kind==="fixed"){if(!integer(c.amount)||!c.sources.length)return fail("invalid-fixed");amount=c.amount;}
  else if(c.kind==="retainer"){if(!integer(c.amount)||!integer(c.includedMinutes,100000)||!integer(c.usedMinutes,100000)||!positive(c.overageRate)||!c.sources.length)return fail("invalid-retainer");amount=c.amount+rounded(BigInt(Math.max(0,c.usedMinutes-c.includedMinutes))*BigInt(c.overageRate),60);}
  else if(c.kind==="success"){if(!integer(c.base)||!integer(c.basisPoints,10000)||c.eventConfirmed!==true||!c.sources.length)return fail("unconfirmed-success");amount=rounded(BigInt(c.base)*BigInt(c.basisPoints),10000);}
  else if(c.kind==="pro-bono"){amount=0;}
  else return fail("unsupported-component");
  if(!Number.isSafeInteger(amount)||amount<0)return fail("amount-overflow");
  lines.push(Object.freeze({id:c.id,kind:c.kind,amount,detail,sources:Object.freeze([...c.sources])}));
 }
 const subtotal=lines.reduce((n,l)=>n+BigInt(l.amount),0n);if(subtotal>BigInt(Number.MAX_SAFE_INTEGER))return fail("amount-overflow");
 const total=cap===null?Number(subtotal):Math.min(cap,Number(subtotal));
 return Object.freeze({ok:true,mode:"synthetic-only",lines:Object.freeze(lines),subtotal:Number(subtotal),capReduction:Number(subtotal)-total,total,currency:"ILS",tax:"not-calculated",postable:false});
}
