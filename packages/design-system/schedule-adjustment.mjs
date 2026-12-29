// Elapsed-minute coordinates within an explicit editable civil-day window.
// Only appointments; no deadlines, billing, external calendar or implicit persistence.
const modes=["move","resize_start","resize_end"];
const grid=n=>Number.isSafeInteger(n)&&n%5===0;
export function createScheduleAdjustment({windowStart=0,windowEnd,start,end,kind="appointment",editable=false}={}){
 if(kind!=="appointment"||editable!==true||![windowStart,windowEnd,start,end].every(grid)||
 windowStart<0||windowEnd>1500||windowEnd<=windowStart||start<windowStart||end>windowEnd||end-start<10||end-start>1440)
  throw new RangeError("Unsupported appointment window");
 let originalStart=start,originalEnd=end,proposalStart=start,proposalEnd=end,mode="move";
 function bounds(){
  const duration=originalEnd-originalStart;
  if(mode==="move")return [windowStart,windowEnd-duration];
  if(mode==="resize_start")return [Math.max(windowStart,originalEnd-1440),originalEnd-10];
  return [originalStart+10,Math.min(windowEnd,originalStart+1440)];
 }
 function snapshot(){
  const [min,max]=bounds(),value=mode==="resize_end"?proposalEnd:proposalStart;
  return Object.freeze({mode,windowStart,windowEnd,start:proposalStart,end:proposalEnd,originalStart,originalEnd,
   duration:proposalEnd-proposalStart,min,max,value,step:5,changed:proposalStart!==originalStart||proposalEnd!==originalEnd});
 }
 function cancel(){proposalStart=originalStart;proposalEnd=originalEnd;return snapshot();}
 return Object.freeze({snapshot,cancel,
  setMode(next){if(!modes.includes(next))throw new RangeError("Unsupported adjustment");if(next!==mode){mode=next;cancel();}return snapshot();},
  propose(value){
   if(!Number.isFinite(value))throw new RangeError("Invalid minute");
   const [min,max]=bounds(),v=Math.max(min,Math.min(max,Math.round(value/5)*5));
   if(mode==="move"){proposalStart=v;proposalEnd=v+originalEnd-originalStart;}
   else if(mode==="resize_start"){proposalStart=v;proposalEnd=originalEnd;}
   else{proposalStart=originalStart;proposalEnd=v;}
   return snapshot();
  },
  apply(){originalStart=proposalStart;originalEnd=proposalEnd;return snapshot();}
 });
}
