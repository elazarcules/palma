import {ENGINE,fail,freeze,isAgorot,isId} from "./exact.mjs";
// CALC-12. Splits an amount between people so the parts always add up to the source.
// mode "parts": positive or zero whole-number weights. mode "percent": weights are
// hundredths of a percent and must total 10,000. A person may instead carry a fixed
// amount; fixed amounts leave the total first and the weights divide what remains.
// Leftover agorot go one each, in the listed order, to people whose exact share was
// rounded down. The order is part of the input and the result names who received one.
export function allocate({total,mode,people}={}){
 if(!isAgorot(total))return fail("invalid-total","total");
 if(mode!=="parts"&&mode!=="percent")return fail("invalid-mode","mode");
 if(!Array.isArray(people)||people.length<1||people.length>200)return fail("invalid-people","people");
 const seen=new Set();let fixed=0n,weights=0n,weighted=0;
 for(const p of people){
  if(!p||!isId(p.id))return fail("invalid-id","people");
  if(seen.has(p.id))return fail("duplicate-id",p.id);
  seen.add(p.id);
  const hasFixed=p.fixed!==undefined,hasWeight=p.weight!==undefined;
  if(hasFixed===hasWeight)return fail("fixed-or-weight",p.id);
  if(hasFixed){if(!isAgorot(p.fixed))return fail("invalid-fixed",p.id);fixed+=BigInt(p.fixed);}
  else{if(!Number.isSafeInteger(p.weight)||p.weight<0||p.weight>1e9)return fail("invalid-weight",p.id);weights+=BigInt(p.weight);weighted++;}
 }
 const pool=BigInt(total)-fixed;
 if(pool<0n)return fail("fixed-exceeds-total","people");
 if(!weighted&&pool>0n)return fail("unallocated-remainder","people");
 if(weighted&&weights===0n)return fail("zero-weights","people");
 if(weighted&&mode==="percent"&&weights!==10000n)return fail("percent-not-100","people");
 let given=0n;
 const lines=people.map(p=>{
  if(p.fixed!==undefined)return{id:p.id,kind:"fixed",amount:p.fixed,extra:0,exact:null};
  const n=pool*BigInt(p.weight),q=n/weights,r=n%weights;given+=q;
  return{id:p.id,kind:"share",amount:Number(q),extra:0,exact:{numerator:n.toString(),denominator:weights.toString()},short:r>0n};
 });
 let left=weighted?pool-given:0n;const leftover=Number(left);
 for(const l of lines){if(left>0n&&l.short){l.amount++;l.extra=1;left--;}delete l.short;}
 return freeze({ok:true,engine:ENGINE,kind:"allocation",currency:"ILS",total,mode,
  fixedTotal:Number(fixed),pool:Number(pool),leftover,extraTo:lines.filter(l=>l.extra).map(l=>l.id),lines});
}
