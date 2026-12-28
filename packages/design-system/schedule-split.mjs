// Shared schedule adjustment reference. Only two explicitly editable adjacent appointments.
// Minute offsets, not dates or binding legal deadlines. A server adapter must recheck
// availability, buffers, permissions, timezone and revision before real commits.
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export function createScheduleSplit({start,end,boundary,minimum=10,step=5,kind="appointment",editable=false}={}){
 if(kind!=="appointment"||editable!==true||!integer(start,0,1439)||!integer(end,start+1,1440)||!integer(step,1,60)||!integer(minimum,step,120)||minimum%step||start%step||end%step||!integer(boundary,start+minimum,end-minimum)||boundary%step||end-start>240)throw new RangeError("Unsupported schedule window");
 let committed=boundary,proposal=boundary;
 const clamp=v=>Math.min(end-minimum,Math.max(start+minimum,Math.round(v/step)*step));
 const snapshot=()=>Object.freeze({start,end,boundary:proposal,committed,minimum,step,first:proposal-start,second:end-proposal,delta:proposal-committed,changed:proposal!==committed});
 return Object.freeze({snapshot,propose(v){if(!Number.isFinite(v))throw new RangeError("Invalid minute");proposal=clamp(v);return snapshot();},cancel(){proposal=committed;return snapshot();},apply(){committed=proposal;return snapshot();}});
}
export const scheduleClock=minute=>{
 if(!integer(minute,0,1440))throw new RangeError("Invalid minute");
 return String(Math.floor(minute/60)).padStart(2,"0")+":"+String(minute%60).padStart(2,"0");
};
