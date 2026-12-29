import {jerusalemDay,jerusalemDayRange,jerusalemClock} from "/packages/design-system/calendar-zone.mjs";
import {createScheduleSplit} from "/packages/design-system/schedule-split.mjs";
import {mountScheduleSplit} from "/packages/design-system/schedule-split-view.mjs";
const id=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const minute=60000;
const same=(a,b)=>Number.isFinite(Date.parse(a))&&Date.parse(a)===Date.parse(b);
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
 const doc=host.ownerDocument,win=doc.defaultView;
 let disposed=false,disposeView=null,busy=false,finish=null,attempt=null,epoch=0;
 const valid=()=>!disposed&&current()&&host.isConnected&&!doc.hidden;
 const el=(tag,value)=>{const e=doc.createElement(tag);if(value!==undefined)e.textContent=value;return e;};
 const btn=(label,fn,kind="quiet")=>{const e=el("button",label);e.type="button";e.className=kind;e.addEventListener("click",fn);return e;};
 const pairs=splitPairs(items,day),root=el("section"),picker=el("div"),instrument=el("div"),review=el("div"),status=el("p");
 status.setAttribute("role","status");root.append(el("h3","שינוי חלוקת זמן"),picker,instrument,review,status);host.replaceChildren(root);
 function clear(){epoch++;attempt=null;finish?.(false);finish=null;busy=false;disposeView?.();disposeView=null;instrument.replaceChildren();review.replaceChildren();status.textContent="";}
 function disable(v){for(const b of picker.querySelectorAll("button"))b.disabled=v;}
 function select(pair){
  if(!valid()||busy)return;clear();disable(false);
  const model=createScheduleSplit({...pair,editable:true});
  const at=m=>pair.origin+m*minute;
  const clock=m=>jerusalemClock(at(m));
  const detailClock=m=>jerusalemClock(at(m),{offset:true})+(jerusalemDay(at(m))!==day?" (למחרת)":"");
  const shifts=jerusalemClock(at(0),{offset:true}).split(" ")[1]!==jerusalemClock(at(pair.end),{offset:true}).split(" ")[1];
  const axisNote=shifts?"שעון ירושלים משתנה בחלון זה. הציר לפי דקות בפועל; הפרשי UTC מופיעים בפרטים.":"שעון ירושלים. ציר הזמן משמאל לימין, לפי דקות בפועל.";
  disposeView=mountScheduleSplit(instrument,{model,labels:pair.labels,allowed:valid,clock,detailClock,axisNote,onApply:async s=>{
   if(!valid()||busy||!s.changed)return false;
   busy=true;disable(true);review.replaceChildren();status.textContent="בודק התנגשויות ביומן האישי.";
   const t=++epoch,base={workspace,first:pair.first,second:pair.second,boundary:new Date(pair.origin+s.boundary*minute).toISOString()};
   try{
    const r=await api("/api/calendar-split-preview",base);
    if(!valid()||t!==epoch)return false;
    if(r?.coverage!=="own_workspace_calendar_only"||r.first!==base.first||r.second!==base.second||!same(r.boundary,base.boundary)||!same(r.start,new Date(pair.origin+s.start*minute).toISOString())||!same(r.end,new Date(pair.origin+s.end*minute).toISOString())||!same(r.currentBoundary,new Date(pair.origin+s.committed*minute).toISOString())||!Number.isSafeInteger(r.conflicts)||r.conflicts<0||!/^[a-f0-9]{64}$/.test(r.revision))throw Error("Invalid preview");
    if(r.conflicts){status.textContent="נמצאה התנגשות. לא ניתן לשמור שינוי זה.";return false;}
    const payload={...base,request:win.crypto.randomUUID(),revision:r.revision,confirmed:true};
    return await new Promise(resolve=>{
     finish=resolve;status.textContent="לא נמצאו התנגשויות ביומן האישי. זמינות חיצונית לא נבדקה.";
     const back=btn("חזרה לעריכה",()=>{if(attempt)return;review.replaceChildren();status.textContent="";finish=null;resolve(false);});
     const confirm=btn("אישור שמירת שני האירועים",async()=>{
      if(!valid()||t!==epoch||confirm.disabled)return;
      confirm.disabled=true;back.disabled=true;const reload=review.querySelector("[data-reload]");if(reload)reload.disabled=true;attempt=payload;status.textContent="שומר את שני האירועים.";
      try{
       const out=await api("/api/calendar-split-apply",payload);
       if(!valid()||t!==epoch)return;
       if(out?.status==="applied"&&out.first===base.first&&out.second===base.second&&same(out.boundary,base.boundary)){
        finish=null;attempt=null;resolve(true);busy=false;review.replaceChildren();onReload("פעולת השינוי אומתה. טוען את היומן מחדש.");return;
       }
       if(["stale","conflict","unchanged"].includes(out?.status)){
        finish=null;attempt=null;resolve(false);busy=false;review.replaceChildren();onReload("לא הוחל שינוי בבקשה זו. טוען את היומן מחדש.");return;
       }
       throw Error("Invalid receipt");
      }catch{
       if(!valid()||t!==epoch)return;
       status.textContent="השמירה לא אומתה. אפשר לבדוק שוב את אותה הפעולה או לטעון מחדש את היומן.";
       confirm.textContent="בדיקת אותה שמירה מחדש";confirm.disabled=false;if(reload)reload.disabled=false;
       if(!review.querySelector("[data-reload]")){
        const refresh=btn("טעינת יומן מחדש",()=>{if(!valid()||t!==epoch||confirm.disabled)return;finish=null;resolve(false);busy=false;onReload("תוצאת הפעולה לא אומתה. טוען את מצב היומן.");});refresh.dataset.reload="true";review.append(refresh);
       }
      }
     },"primary");
     review.append(el("p","יש לאשר שמירה של שני האירועים יחד. גבולות הזמן החיצוניים והמרווחים נשמרים."),back,confirm);
    });
   }catch{if(valid()&&t===epoch)status.textContent="בדיקת השינוי לא אומתה. רעננו את היומן אם המועדים השתנו.";return false;}
   finally{if(valid()&&t===epoch){busy=false;disable(false);}}
  }});
 }
 for(const p of pairs)picker.append(btn(p.labels.join(" / "),()=>select(p)));
 if(!pairs.length)picker.append(el("p","אין שני אירועים סמוכים המתאימים לשינוי חלוקת זמן."));
 return {busy:()=>busy,dispose(){disposed=true;clear();host.replaceChildren();}};
}
