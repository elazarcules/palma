// Bounded Jerusalem recurrence preview. Not an RFC 5545 parser or a persistence API.
import {jerusalemDayRange,jerusalemWallCandidates} from "./calendar-zone.mjs";
const DAY=86400000,MINUTE=60000;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const clock=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const date=t=>new Date(t).toISOString().slice(0,10);
const weekday=t=>new Date(t).getUTCDay();
const month=t=>{const d=new Date(t);return d.getUTCFullYear()*12+d.getUTCMonth();};
function civil(s){
 if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<"1900-01-02"||s>"2099-12-30")throw new RangeError("Unsupported civil date");
 const t=Date.parse(s+"T00:00:00Z");
 if(!Number.isFinite(t)||date(t)!==s)throw new RangeError("Invalid civil date");
 return t;
}
function check(rule){
 if(!rule||!uuid.test(rule.seriesId??"")||!["daily","weekly","monthly"].includes(rule.frequency)||
 !Number.isInteger(rule.interval)||rule.interval<1||rule.interval>52||typeof rule.time!=="string"||!clock.test(rule.time)||
 !Number.isInteger(rule.durationMinutes)||rule.durationMinutes<10||rule.durationMinutes>1440||
 !["review","earlier","later"].includes(rule.fold))throw new RangeError("Invalid recurrence rule");
 const start=civil(rule.startDate),until=civil(rule.untilDate);
 if(until<start||until-start>365*DAY)throw new RangeError("Preview window exceeds 366 civil dates");
 const count=rule.count??null;
 if(count!==null&&(!Number.isInteger(count)||count<1||count>366))throw new RangeError("Invalid recurrence count");
 let days=[weekday(start)];
 if(rule.frequency==="weekly"){
  if(rule.weekdays!==undefined){
   if(!Array.isArray(rule.weekdays)||rule.weekdays.length<1||rule.weekdays.length>7||
     !rule.weekdays.every(x=>Number.isInteger(x)&&x>=0&&x<=6)||new Set(rule.weekdays).size!==rule.weekdays.length||
     !rule.weekdays.includes(weekday(start)))throw new RangeError("Invalid weekly days");
   days=[...rule.weekdays];
  }
 }else if(rule.weekdays!==undefined)throw new RangeError("Weekdays require weekly frequency");
 return {start,until,count,days};
}
export function previewRecurrence(rule){
 const {start,until,count,days}=check(rule),slots=[],skippedMonths=[];
 const anchorDay=new Date(start).getUTCDate(),weekStart=start-((weekday(start)+6)%7)*DAY;
 const resolved=(t)=>{
  const nominalDate=date(t),nominalLocal=nominalDate+"T"+rule.time;
  // Within this restricted one-slot-per-civil-day model, time and offset changes
  // do not change the key. Moving to another date requires a persisted override.
  const key=rule.seriesId+"/"+nominalDate;
  const range=jerusalemDayRange(nominalDate),choices=range?jerusalemWallCandidates(nominalLocal):[];
  const base={key,nominalDate,nominalLocal};
  if(!range)return Object.freeze({...base,status:"unsupported_day",start:null,end:null,choices:Object.freeze([])});
  if(choices.length===0)return Object.freeze({...base,status:"gap",start:null,end:null,choices});
  if(choices.length>1&&rule.fold==="review")return Object.freeze({...base,status:"fold",start:null,end:null,choices});
  const chosen=rule.fold==="later"?choices.at(-1):choices[0];
  const end=new Date(Date.parse(chosen.instant)+rule.durationMinutes*MINUTE).toISOString();
  return Object.freeze({...base,status:"ready",start:chosen.instant,end,offset:chosen.offset,choices});
 };
 for(let t=start;t<=until;t+=DAY){
  if(count!==null&&slots.length===count)break;
  const d=new Date(t),m=month(t)-month(start);
  let include=false;
  if(rule.frequency==="daily")include=((t-start)/DAY)%rule.interval===0;
  if(rule.frequency==="weekly")include=Math.floor((t-weekStart)/(7*DAY))%rule.interval===0&&days.includes(weekday(t));
  if(rule.frequency==="monthly"&&m%rule.interval===0){
   include=d.getUTCDate()===anchorDay;
   // Missing day is skipped, never rolled to the next month or clamped.
   if(new Date(t+DAY).getUTCMonth()!==d.getUTCMonth()&&d.getUTCDate()<anchorDay)
    skippedMonths.push(date(t).slice(0,7));
  }
  if(include)slots.push(resolved(t));
 }
 const countReached=count===null||slots.length===count;
 return Object.freeze({seriesId:rule.seriesId,slots:Object.freeze(slots),skippedMonths:Object.freeze(skippedMonths),
  countReached,ready:countReached&&slots.length>0&&slots.every(s=>s.status==="ready")});
}
// Select nominal identities only. Does not mutate, authorize or persist anything.
export function recurrenceScope(preview,key,scope){
 if(!["one","future","all"].includes(scope)||!preview||!Array.isArray(preview.slots))throw new RangeError("Invalid scope");
 const index=preview.slots.findIndex(s=>s.key===key);
 if(index<0)throw new RangeError("Unknown occurrence");
 const selected=scope==="one"?[preview.slots[index]]:scope==="future"?preview.slots.slice(index):preview.slots;
 return Object.freeze(selected.map(s=>s.key));
}
