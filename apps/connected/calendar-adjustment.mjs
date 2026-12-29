import {jerusalemDay,jerusalemDayRange,jerusalemClock} from "/packages/design-system/calendar-zone.mjs";
import {createScheduleAdjustment} from "/packages/design-system/schedule-adjustment.mjs";
import {mountScheduleAdjustment} from "/packages/design-system/schedule-adjustment-view.mjs";
import {mountCalendarAdjustmentReview,sameInstant as same} from "/calendar-adjustment-review.mjs";
const id=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,minute=60000;
export function adjustmentOptions(items,day){
 const range=jerusalemDayRange(day);if(!Array.isArray(items)||!range)return [];
 const origin=Date.parse(range.start),windowEnd=range.minutes;
 if(origin%300000||windowEnd%5)return [];
 const out=[];
 for(const event of items){
  if(!event||!id.test(event.id)||typeof event.title!=="string"||!event.title.trim()||event.cancelled_at||
   ![event.before_minutes,event.after_minutes].every(n=>Number.isInteger(n)&&n>=0&&n<=120))continue;
  const start=(Date.parse(event.starts_at)-origin)/minute,end=(Date.parse(event.ends_at)-origin)/minute;
  try{
   createScheduleAdjustment({windowEnd,start,end,editable:true});
   const label=event.title+" ("+jerusalemClock(origin+start*minute,{offset:true})+")";
   out.push({event:event.id,title:event.title,label,origin,windowEnd,start,end,before:event.before_minutes,after:event.after_minutes});
  }catch{}
 }
 return out;
}
export function mountConnectedAdjustment(host,{workspace,items,day,api,current,onReload}){
 return mountCalendarAdjustmentReview(host,{title:"הזזה ושינוי משך",options:adjustmentOptions(items,day),empty:"אין אירועים המתאימים להתאמה ביום זה.",api,current,onReload,
 previewPath:"/api/calendar-adjust-preview",applyPath:"/api/calendar-adjust-apply",confirmLabel:"אישור שמירת האירוע",reviewText:"יש לאשר את המועד המוצע. מרווחי ההכנה וההתארגנות נשמרים.",savingText:"שומר את האירוע.",
 mount(instrument,option,allowed,onApply){
  const at=m=>option.origin+m*minute,clock=m=>jerusalemClock(at(m)),detailClock=m=>jerusalemClock(at(m),{offset:true})+(jerusalemDay(at(m))!==day?" (למחרת)":"");
  return mountScheduleAdjustment(instrument,{model:createScheduleAdjustment({...option,editable:true}),title:option.title,allowed,onApply,clock,detailClock,
   axisNote:option.windowEnd!==1440?"שעון ירושלים משתנה ביום זה. הציר לפי דקות בפועל; הפרשי UTC מופיעים בפרטים.":"שעון ירושלים. ציר הזמן משמאל לימין, לפי דקות בפועל."});
 },
 prepare(option,s){
  const iso=m=>new Date(option.origin+m*minute).toISOString();
  const base={workspace,event:option.event,mode:s.mode,start:iso(s.start),end:iso(s.end)};
  const matchesReceipt=r=>r.event===base.event&&r.mode===base.mode&&same(r.start,base.start)&&same(r.end,base.end);
  return {base,matchesReceipt,matchesPreview:r=>matchesReceipt(r)&&same(r.currentStart,iso(s.originalStart))&&same(r.currentEnd,iso(s.originalEnd))&&r.before===option.before&&r.after===option.after};
 }
 });
}
