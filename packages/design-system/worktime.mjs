// PT-A synthetic model only. No persistence, payroll, invoice or real identity.
export function createWorktime({now=Date.now,scopes=["personal","firm"]}={}){
 const states=new Map(scopes.map(s=>[s,{attendance:null,days:[],entries:[]}]));
 let activity=null,serial=0,last=-Infinity;
 function time(){const t=now();if(!Number.isSafeInteger(t)||t<0||t<last)throw Error("Clock unavailable");last=t;return t;}
 function get(s){const v=states.get(s);if(!v)throw Error("Unknown scope");return v;}
 function duration(r,t){return r.ms+(r.since===null?0:t-r.since);}
 function copy(r,t){return r?{state:r.since===null?"paused":"running",ms:duration(r,t),label:r.label??null,matter:r.matter??null}:null;}
 function fresh(t,extra={}){return {ms:0,since:t,...extra};}
 function pause(r,t){if(r.since===null)throw Error("Already paused");r.ms=duration(r,t);r.since=null;}
 function resume(r,t){if(r.since!==null)throw Error("Already running");r.since=t;}
 function entry(s,{ms,matter=null,label,source,date}){if(!Number.isSafeInteger(ms)||ms<=0)throw Error("Positive duration required");const e={id:++serial,rawMs:ms,ms,matter,label,source,date,status:"draft"};get(s).entries.push(e);return {...e};}
 const day=t=>{const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jerusalem",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(t).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;};
 function checkTarget(matter,label){if(matter!==null&&typeof matter!=="string")throw Error("Invalid matter");if(typeof label!=="string"||!label.trim())throw Error("Invalid label");}
 return {
  snapshot(s){const v=get(s),t=time();return {attendance:copy(v.attendance,t),activity:activity?.scope===s?copy(activity,t):null,otherActivity:!!activity&&activity.scope!==s,entries:v.entries.map(e=>({...e})),days:v.days.map(d=>({...d}))};},
  startDay(s){const v=get(s);if(v.attendance)throw Error("Day already open");const t=time();v.attendance=fresh(t,{date:day(t)});},
  pauseDay(s){const r=get(s).attendance;if(!r)throw Error("No day");pause(r,time());},
  resumeDay(s){const r=get(s).attendance;if(!r)throw Error("No day");resume(r,time());},
  finishDay(s){const v=get(s),r=v.attendance;if(!r)throw Error("No day");const t=time();v.days.push({date:r.date,ms:duration(r,t)});v.attendance=null;},
  startActivity(s,matter=null,label="עבודה ללא שיוך"){get(s);checkTarget(matter,label);if(activity)throw Error("Another activity is open");const t=time();activity=fresh(t,{scope:s,matter,label,date:day(t)});},
  pauseActivity(s){get(s);if(activity?.scope!==s)throw Error("No activity");pause(activity,time());},
  resumeActivity(s){get(s);if(activity?.scope!==s)throw Error("No activity");resume(activity,time());},
  stopActivity(s){get(s);if(activity?.scope!==s)throw Error("No activity");const t=time(),r=activity,ms=duration(r,t);const saved=ms>0?entry(s,{ms,matter:r.matter,label:r.label,source:"timer",date:r.date}):null;activity=null;return saved;},
  manual(s,minutes,matter=null,label="עבודה ללא שיוך"){get(s);checkTarget(matter,label);if(!Number.isInteger(minutes)||minutes<1||minutes>1440)throw Error("Invalid minutes");const t=time();return entry(s,{ms:minutes*60000,matter,label,source:"manual",date:day(t)});},
  review(s,id,{matter,label,minutes}={}){const r=get(s).entries.find(x=>x.id===id);if(!r||r.status!=="draft")throw Error("No draft");checkTarget(matter,label);if(minutes!==undefined&&(!Number.isInteger(minutes)||minutes<1||minutes>1440))throw Error("Invalid minutes");if(minutes!==undefined)r.ms=minutes*60000;r.matter=matter;r.label=label;r.status="reviewed";return {...r};},
  reset(s){get(s);states.set(s,{attendance:null,days:[],entries:[]});if(activity?.scope===s)activity=null;}
 };
}
export function worktimeLabel(ms){const n=Math.max(0,Math.floor(ms/1000));return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,"0")).join(":");}
