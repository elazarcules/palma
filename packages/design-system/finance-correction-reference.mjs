// @palma-gap finance.document-corrections
// Pure preview for synthetic original amounts. No issuance, refunds or tax calculation.
const id=v=>typeof v==="string"&&/^[a-zA-Z0-9_.-]{1,80}$/.test(v);
const amount=v=>Number.isSafeInteger(v)&&v>=0;
const blocked=reason=>Object.freeze({ok:false,reason,mode:"synthetic-only"});
export function previewDemoCredit(original,{entity,revision,lines}={}){
 if(!original||original.mode!=="synthetic-only"||!id(entity)||original.entity!==entity||!id(original.id)||!amount(revision)||original.revision!==revision)return blocked("scope-or-revision");
 if(!["invoice","invoice-receipt"].includes(original.kind)||original.issuance!=="issued-fixture"||original.outcome!=="known"||original.period!=="open-fixture"||original.currency!=="ILS")return blocked("review-required");
 if(!Array.isArray(original.lines)||!original.lines.length||!Array.isArray(lines)||!lines.length||lines.length>original.lines.length||!amount(original.paid)||!amount(original.refunded)||original.refunded>original.paid)return blocked("invalid-lines");
 const map=new Map();
 for(const l of original.lines){if(!l||!id(l.id)||map.has(l.id)||!amount(l.gross)||!amount(l.credited)||l.credited>l.gross)return blocked("invalid-original");map.set(l.id,l);}
 const sum=(arr,k)=>arr.reduce((n,x)=>n+BigInt(x[k]),0n);
 const gross=sum(original.lines,"gross"),prior=sum(original.lines,"credited"),paid=BigInt(original.paid),refunded=BigInt(original.refunded);
 if(gross>BigInt(Number.MAX_SAFE_INTEGER)||paid>gross)return blocked("invalid-original");
 const seen=new Set();let credit=0n;
 for(const l of lines){if(!l||!id(l.id)||seen.has(l.id)||!map.has(l.id)||!amount(l.amount)||l.amount===0)return blocked("invalid-credit");seen.add(l.id);const source=map.get(l.id);if(l.amount>source.gross-source.credited)return blocked("overcredit");credit+=BigInt(l.amount);}
 const corrected=gross-prior-credit,netPaid=paid-refunded,difference=corrected-netPaid;
 return Object.freeze({ok:true,mode:"synthetic-only",originalId:original.id,revision,credit:Number(credit),remainingCreditable:Number(corrected),receivable:Number(difference>0n?difference:0n),customerCredit:Number(difference<0n?-difference:0n),refundExecuted:false,receiptCorrectionRequired:original.kind==="invoice-receipt",tax:"not-calculated",postable:false});
}
