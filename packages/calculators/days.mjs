import {ENGINE,fail,formatDay,freeze,parseDay} from "./exact.mjs";
const MAX_SPAN=73050; // 200 years
// CALC-35. Counts days between two calendar dates. It does not compute a legal
// deadline: it never applies a recess, holiday or court rule by itself.
// Whether each end date counts is a required choice, never a silent default.
// skip.weekdays uses 0=Sunday..6=Saturday. skip.ranges are inclusive and carry the
// caller's reason, so the result can show every day that was left out and why.
export function countDays({from,to,countFirst,countLast,skip={}}={}){
 const a=parseDay(from),b=parseDay(to);
 if(a===null)return fail("invalid-date","from");
 if(b===null)return fail("invalid-date","to");
 if(b<a)return fail("end-before-start","to");
 if(b-a>MAX_SPAN)return fail("span-too-long","to");
 if(typeof countFirst!=="boolean")return fail("choice-required","countFirst");
 if(typeof countLast!=="boolean")return fail("choice-required","countLast");
 if(!skip||typeof skip!=="object"||Array.isArray(skip))return fail("invalid-skip","skip");
 const weekdays=skip.weekdays??[],ranges=skip.ranges??[];
 if(!Array.isArray(weekdays)||weekdays.some(d=>!Number.isInteger(d)||d<0||d>6)||new Set(weekdays).size!==weekdays.length)return fail("invalid-weekdays","skip.weekdays");
 if(!Array.isArray(ranges)||ranges.length>500)return fail("invalid-ranges","skip.ranges");
 const parsed=[];
 for(const r of ranges){
  const x=parseDay(r?.from),y=parseDay(r?.to);
  if(x===null||y===null||y<x||typeof r.reason!=="string"||!r.reason.trim()||r.reason.length>200)return fail("invalid-ranges","skip.ranges");
  parsed.push({x,y,reason:r.reason.trim()});
 }
 let counted=0;const skipped=[];
 for(let d=a;d<=b;d++){
  // Same-day input has one day, which counts if either end is chosen.
  if(a===b?!(countFirst||countLast):(d===a&&!countFirst)||(d===b&&!countLast))continue;
  const weekday=(((d+4)%7)+7)%7; // 1970-01-01 was a Thursday
  const hit=parsed.find(r=>d>=r.x&&d<=r.y);
  if(hit)skipped.push({date:formatDay(d),reason:hit.reason});
  else if(weekdays.includes(weekday))skipped.push({date:formatDay(d),reason:`weekday-${weekday}`});
  else counted++;
 }
 return freeze({ok:true,engine:ENGINE,kind:"day-count",legalDeadline:false,from,to,countFirst,countLast,
  elapsed:b-a,counted,skippedCount:skipped.length,skipped});
}
