import {jerusalemDay,jerusalemDayRange,jerusalemClock} from "/packages/design-system/calendar-zone.mjs";
import {createScheduleSplit} from "/packages/design-system/schedule-split.mjs";
import {mountScheduleSplit} from "/packages/design-system/schedule-split-view.mjs";
import {mountCalendarAdjustmentReview,sameInstant as same} from "/calendar-adjustment-review.mjs";
const id=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const minute=60000;
// The client only proposes a narrow subset of the server's eligible windows.
export function splitPairs(items,day){
 const range=jerusalemDayRange(day);if(!Array.isArray(items)||!range)return [];
 const dayStart=Date.parse(range.start),dayEnd=Date.parse(range.end);
 const rows=[...items].sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
 const result=[];
 for(let i=0;i<rows.length-1;i++){
  const a=rows[i],z=rows[i+1];
  if(!id.test(a?.id)||!id.test(z?.id)||a.id===z.id||typeof a.title!=="string"||typeof z.title!=="string"||a.after_minutes!==0||z.before_minutes!==0||!same(a.ends_at,z.starts_at))continue;
  const origin=Date.parse(a.starts_at),last=Date.parse(z.ends_at),middle=Date.parse(a.ends_at);
  if(![origin,last,middle].every(v=>Number.isFinite(v)&&v%300000===0)||origin<dayStart||last>dayEnd)continue;
  const start=0,end=(last-origin)/minute,boundary=(middle-origin)/minute;
  try{createScheduleSplit({start,end,boundary,editable:true});result.push({first:a.id,second:z.id,labels:[a.title,z.title],origin,start,end,boundary});}catch{}
 }
 return result;
}
export function mountConnectedSplit(host,{workspace,items,day,api,current,onReload}){
 return mountCalendarAdjustmentReview(host,{title:"שינוי חלוקת זמן",options:splitPairs(items,day).map(p=>({...p,label:p.labels.join(" / ")})),empty:"אין שני אירועים סמוכים המתאימים לשינוי חלוקת זמן.",api,current,onReload,
 previewPath:"/api/calendar-split-preview",applyPath:"/api/calendar-split-apply",confirmLabel:"אישור שמירת שני האירועים",savingText:"שומר את שני האירועים.",reviewText:"יש לאשר שמירה של שני האירועים יחד. גבולות הזמן החיצוניים והמרווחים נשמרים.",
 mount(instrument,pair,allowed,onApply){
  const model=createScheduleSplit({...pair,editable:true}),at=m=>pair.origin+m*minute;
  const clock=m=>jerusalemClock(at(m)),detailClock=m=>jerusalemClock(at(m),{offset:true})+(jerusalemDay(at(m))!==day?" (למחרת)":"");
  const shifts=jerusalemClock(at(0),{offset:true}).split(" ")[1]!==jerusalemClock(at(pair.end),{offset:true}).split(" ")[1];
  return mountScheduleSplit(instrument,{model,labels:pair.labels,allowed,clock,detailClock,onApply,axisNote:shifts?"שעון ירושלים משתנה בחלון זה. הציר לפי דקות בפועל; הפרשי UTC מופיעים בפרטים.":"שעון ירושלים. ציר הזמן משמאל לימין, לפי דקות בפועל."});
 },
 prepare(pair,s){
  const iso=m=>new Date(pair.origin+m*minute).toISOString();
  const base={workspace,first:pair.first,second:pair.second,boundary:iso(s.boundary)};
  const matchesReceipt=r=>r.first===base.first&&r.second===base.second&&same(r.boundary,base.boundary);
  return {base,matchesReceipt,matchesPreview:r=>matchesReceipt(r)&&same(r.start,iso(s.start))&&same(r.end,iso(s.end))&&same(r.currentBoundary,iso(s.committed))};
 }
 });
}
