// Pure synthetic civil-time planning model. No legal computation, provider reads or writes.
export const PURPOSES=Object.freeze(["appointment","work_target","binding_deadline","factual_event","authority_event"]);
export function civilDate(s){
 if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;
 const [y,m,d]=s.split("-").map(Number);if(y<1||m<1||m>12||d<1||d>31)return null;
 const x=new Date(0);x.setUTCFullYear(y,m-1,d);x.setUTCHours(0,0,0,0);
 return x.getUTCFullYear()===y&&x.getUTCMonth()===m-1&&x.getUTCDate()===d?x:null;
}
export function minuteOfDay(s){if(typeof s!=="string"||!/^\d{2}:\d{2}$/.test(s))return null;const [h,m]=s.split(":").map(Number);return h<24&&m<60?h*60+m:null;}
export const clockLabel=n=>String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
export function overlaps(a,b){return a.start<b.end&&b.start<a.end;}
const interval=x=>x&&Number.isInteger(x.start)&&Number.isInteger(x.end)&&x.start>=0&&x.start<x.end&&x.end<=1440;
const advisory=(code)=>({code,severity:"advisory"});
const unknown=()=>({code:"unknown",severity:"unknown"});
const hard=code=>({code,severity:"block"});
export function evaluateDraft(draft,context={}){
 const {purpose,date,time,duration,bufferBefore=0,bufferAfter=0,linkedDeadline=null}=draft;
 if(!PURPOSES.includes(purpose)||!civilDate(date))return {issues:[hard("invalid_date")],alternatives:[],canPreview:false};
 const issues=[],day=context.days?.[date],known=context.complete===true&&day?.complete===true&&Array.isArray(day.busy)&&day.busy.every(interval)&&interval(day.hours);
 const booking=purpose==="appointment"||purpose==="work_target"&&draft.reserve===true;
 if(day?.holiday&&purpose!=="factual_event")issues.push(advisory("holiday"));
 if(day?.closure&&purpose!=="factual_event")issues.push(booking?hard("closure"):advisory("closure"));
 if(purpose==="work_target"&&civilDate(linkedDeadline)&&date>linkedDeadline)issues.push(advisory("after_deadline"));
 if(purpose==="binding_deadline"||purpose==="factual_event"||purpose==="authority_event"||!booking){
  // This slice stores no source date and never changes one. No occupancy evaluation for facts/deadlines.
  if(purpose==="authority_event"&&!known)issues.push(unknown());
  return {issues,alternatives:[],canPreview:!issues.some(x=>x.severity==="block"),date,sourceDate:date,occupancyChecked:false};
 }
 const start=minuteOfDay(time);
 if(start===null||!Number.isInteger(duration)||duration<1||duration>1440||![bufferBefore,bufferAfter].every(n=>Number.isInteger(n)&&n>=0&&n<=1440)||start+duration>1440||start-bufferBefore<0||start+duration+bufferAfter>1440){
  issues.push(hard("invalid_time"));return {issues,alternatives:[],canPreview:false,date,occupancyChecked:false};
 }
 const window={start:start-bufferBefore,end:start+duration+bufferAfter};
 // Partial sources can still establish positive conflicts; never establish a free slot.
 const busy=Array.isArray(day?.busy)?day.busy.filter(interval):[];
 if(busy.some(b=>overlaps(window,b)))issues.push(advisory("conflict"));
 if(interval(day?.hours)&&(window.start<day.hours.start||window.end>day.hours.end))issues.push(advisory("outside_hours"));
 if(!known)issues.push(unknown());
 const alternatives=[];
 if(known&&!day.closure&&issues.some(x=>["conflict","outside_hours"].includes(x.code))){
  const earliest=day.hours.start+bufferBefore,latest=day.hours.end-duration-bufferAfter;
  for(let n=Math.ceil(earliest/15)*15;n<=latest;n+=15){
   if(n===start)continue;
   const w={start:n-bufferBefore,end:n+duration+bufferAfter};if(!busy.some(b=>overlaps(w,b)))alternatives.push(n);
  }
  alternatives.sort((a,b)=>Math.abs(a-start)-Math.abs(b-start)||a-b);
 }
 return {issues,alternatives:alternatives.slice(0,3).map(clockLabel),canPreview:!issues.some(x=>x.severity==="block"),date,occupancyChecked:known,window};
}
export function monthDays(date){
 const x=civilDate(date);if(!x)return [];
 const y=x.getUTCFullYear(),m=x.getUTCMonth();x.setUTCDate(1);const first=x.getUTCDay(),result=Array(first).fill(null);
 while(x.getUTCFullYear()===y&&x.getUTCMonth()===m){result.push(x.toISOString().slice(0,10));x.setUTCDate(x.getUTCDate()+1);}
 return result;
}
export function shiftMonth(date,delta){
 const x=civilDate(date);if(!x||!Number.isInteger(delta))return null;
 x.setUTCDate(1);x.setUTCMonth(x.getUTCMonth()+delta);
 return x.getUTCFullYear()>=1&&x.getUTCFullYear()<=9999?x.toISOString().slice(0,10):null;
}
export const DEMO_CONTEXT=Object.freeze({complete:true,zone:"Asia/Jerusalem",days:Object.freeze({
 "2027-01-13":Object.freeze({complete:true,hours:Object.freeze({start:540,end:1020}),busy:Object.freeze([Object.freeze({start:615,end:660})])}),
 "2027-01-14":Object.freeze({complete:true,holiday:"ערב חג לדוגמה (נתון בדוי)",hours:Object.freeze({start:540,end:780}),busy:Object.freeze([])}),
 "2027-01-15":Object.freeze({complete:true,closure:true,hours:Object.freeze({start:540,end:1020}),busy:Object.freeze([])}),
 "2027-01-16":Object.freeze({complete:false,hours:Object.freeze({start:540,end:1020}),busy:Object.freeze([])}),
 "2027-01-17":Object.freeze({complete:true,hours:Object.freeze({start:540,end:1020}),busy:Object.freeze([])})
})});
