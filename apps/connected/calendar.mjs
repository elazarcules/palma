// Local calendar, intentionally separate from binding deadlines and the public synthetic demo.
export function mountCalendar(host,{workspace,api,current}){
 const doc=host.ownerDocument;
 const el=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const root=el("details"),summary=el("summary","יומן אישי במרחב — בדיקה מקומית");root.className="palma-disclosure";
 const panel=el("div"),form=el("form"),notice=el("p"),list=el("div"),review=el("div");
 notice.setAttribute("role","status");root.append(summary,panel);panel.append(el("p","נתוני בדיקה בלבד. השעות מוזנות ב־UTC ומוצגות גם בשעון ירושלים. נבדק היומן האישי במרחב הזה בלבד, לא זמינות עמיתים, חגים או יומנים חיצוניים."),form,review,notice,list);
 host.replaceChildren(root);
 let disposed=false,epoch=0,operation=0,listEpoch=0,controller=null,listController=null,working=false,pending=null,prepared=null;
 const valid=()=>!disposed&&current()&&root.isConnected&&root.open&&!doc.hidden;
 const button=(label,fn)=>{const b=el("button",label);b.type="button";b.addEventListener("click",fn);return b;};
 function field(label,type){const l=el("label",label),input=el("input");input.type=type;input.required=true;l.append(input);const row=el("p");row.append(l);form.append(row);return input;}
 const title=field("כותרת סינתטית","text");title.maxLength=240;title.autocomplete="off";
 const start=field("התחלה — UTC","datetime-local"),end=field("סיום — UTC","datetime-local");start.step=end.step="60";
 const before=field("מרווח לפני (דקות)","number"),after=field("מרווח אחרי (דקות)","number");
 for(const input of [before,after]){input.min="0";input.max="120";input.step="1";input.value="0";}
 const day=el("input");day.type="date";day.required=true;const dl=el("label","יום לתצוגה (UTC)");dl.append(day);
 const now=new Date();day.value=now.toISOString().slice(0,10);const base=day.value;start.value=base+"T09:00";end.value=base+"T09:45";
 const check=el("button","בדיקת התנגשויות");check.type="submit";check.className="primary";form.append(check);
 panel.insertBefore(dl,list);const reload=button("טען יומן ליום הנבחר",()=>void refresh());panel.insertBefore(reload,list);
 const localFmt=new Intl.DateTimeFormat("he-IL",{dateStyle:"short",timeStyle:"short",timeZone:"Asia/Jerusalem",hourCycle:"h23"});
 function instant(v){if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v))return null;const d=new Date(v+":00.000Z");return Number.isFinite(+d)&&d.toISOString()===v+":00.000Z"?d.toISOString():null;}
 function payload(){if(!form.reportValidity())return null;const s=instant(start.value),e=instant(end.value),b=Number(before.value),a=Number(after.value),t=title.value.trim();
 if(!s||!e||e<=s||!t||!Number.isInteger(b)||!Number.isInteger(a)||b<0||a<0||b>120||a>120)return null;return {workspace,title:t,start:s,end:e,before:b,after:a};}
 function invalidate(){epoch++;controller?.abort();controller=null;prepared=null;review.replaceChildren();notice.textContent="";}
 for(const input of [title,start,end,before,after])input.addEventListener("input",invalidate);
 function setWorking(v){working=v;check.disabled=v;for(const i of [title,start,end,before,after])i.disabled=v;}
 async function refresh(){
  if(!valid()||!day.value)return;const requested=day.value,t=++listEpoch;listController?.abort();const c=new AbortController();listController=c;
  const from=instant(requested+"T00:00");if(!from)return;const to=new Date(Date.parse(from)+86400000).toISOString();
  list.replaceChildren(el("p","טוען יומן"));
  try{const r=await api("/api/calendar-list",{workspace,start:from,end:to},c.signal);if(!valid()||t!==listEpoch||day.value!==requested)return;
   if(!Array.isArray(r?.items))throw Error();list.replaceChildren();
   if(!r.items.length)list.append(el("p","אין אירועים אישיים במרחב ביום זה."));
   for(const event of r.items){const row=el("section");row.className="panel";row.append(el("p",event.title),el("p",localFmt.format(new Date(event.starts_at))+" – "+localFmt.format(new Date(event.ends_at))+" · שעון ירושלים"));
    const cancel=button("ביטול אירוע",()=>{if(!valid()||working)return;const actions=el("div");actions.append(el("p","לבטל את האירוע ביומן המקומי?"),button("אישור ביטול",async()=>{if(!valid()||working)return;const cancelEpoch=epoch,op=++operation;setWorking(true);try{await api("/api/calendar-cancel",{workspace,event:event.id,confirmed:true});if(valid()&&epoch===cancelEpoch){invalidate();notice.textContent="הביטול נבדק מחדש ביומן.";await refresh();}}catch{if(valid()&&epoch===cancelEpoch)notice.textContent="הביטול לא אומת.";}finally{if(valid()&&op===operation)setWorking(false);}}),button("חזרה",()=>{actions.remove();cancel.disabled=false;}));row.append(actions);cancel.disabled=true;});row.append(cancel);list.append(row);
   }
   if(r.truncated)list.append(el("p","מוצגים עד 50 אירועים; זו אינה רשימה מלאה."));
  }catch{if(valid()&&t===listEpoch&&day.value===requested)list.replaceChildren(el("p","לא ניתן לאמת את היומן."));}
 }
 day.addEventListener("change",()=>void refresh());
 form.addEventListener("submit",async e=>{
  e.preventDefault();if(!valid()||working)return;const p=payload();if(!p){notice.textContent="יש לבדוק את פרטי המועד.";return;}
  invalidate();const t=epoch,c=new AbortController();controller=c;setWorking(true);
  try{const r=await api("/api/calendar-preview",p,c.signal);if(!valid()||t!==epoch||c.signal.aborted)return;
   if(!Number.isInteger(r?.count)||r.count<0||!/^([a-f0-9]{64})$/.test(r.revision))throw Error();
   const key=JSON.stringify(p);if(!pending||pending.key!==key)pending={key,request:crypto.randomUUID()};
   prepared={p,revision:r.revision,request:pending.request};const ticket=prepared;
   review.append(el("p",localFmt.format(new Date(p.start))+" – "+localFmt.format(new Date(p.end))+" · שעון ירושלים"),el("p",r.count?"נמצאו "+r.count+" התנגשויות ביומן האישי במרחב, כולל מרווחים.":"לא נמצאו התנגשויות ביומן האישי במרחב. זמינות חיצונית לא נבדקה."));
   const ack=el("input");ack.type="checkbox";if(r.count){const l=el("label","אני מאשר חפיפה ביומן האישי");l.prepend(ack);review.append(l);}
   const commit=button("שמירת אירוע בדיקה",async()=>{
    if(!valid()||working||prepared!==ticket||r.count&&!ack.checked)return;
    const op=++operation;setWorking(true);commit.disabled=true;
    try{const result=await api("/api/calendar-record",{...ticket.p,request:ticket.request,revision:ticket.revision,acceptOverlap:ack.checked});
     if(!valid()||prepared!==ticket)return;
     if(result?.status==="created"||result?.status==="existing"){pending=null;invalidate();notice.textContent="האירוע נשמר ביומן המקומי.";day.value=p.start.slice(0,10);await refresh();}
     else if(result?.status==="stale"||result?.status==="conflict"){invalidate();notice.textContent="הזמינות השתנתה או קיימת התנגשות. נדרשת בדיקה חדשה.";}
     else if(result?.status==="cancelled"){pending=null;invalidate();notice.textContent="הבקשה מתייחסת לאירוע שבוטל.";}
     else throw Error();
    }catch{if(valid()&&prepared===ticket)notice.textContent="השמירה לא אומתה. ניתן לנסות שוב עם אותם פרטים באותו סשן.";}
    finally{if(valid()&&op===operation){setWorking(false);if(prepared===ticket)commit.disabled=!!r.count&&!ack.checked;}}
   });
   commit.disabled=r.count>0;ack.addEventListener("change",()=>{if(!working)commit.disabled=!ack.checked;});review.append(commit);
  }catch{if(valid()&&t===epoch)notice.textContent="לא ניתן לאמת זמינות.";}
  finally{if(valid()&&t===epoch)setWorking(false);}
 });
 function hide(){if(!root.open||doc.hidden){invalidate();operation++;listEpoch++;listController?.abort();list.replaceChildren();setWorking(false);}else if(root.open&&!doc.hidden)void refresh();}
 root.addEventListener("toggle",()=>{if(root.open&&!doc.hidden)void refresh();else hide();});
 doc.addEventListener("visibilitychange",hide);
 return ()=>{disposed=true;invalidate();listEpoch++;listController?.abort();doc.removeEventListener("visibilitychange",hide);host.replaceChildren();};
}
