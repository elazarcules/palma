import {jerusalemDay,jerusalemDayRange,jerusalemClock,jerusalemWallCandidates} from "/packages/design-system/calendar-zone.mjs";
import {semanticLabel} from "/packages/design-system/semantic.mjs";
import {mountConnectedSplit} from "/calendar-split.mjs";
import {mountConnectedAdjustment} from "/calendar-adjustment.mjs";
// Local calendar, intentionally separate from binding deadlines and the public synthetic demo.
export function mountCalendar(host,{workspace,api,current}){
 const doc=host.ownerDocument;
 const el=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const root=el("details"),summary=el("summary","יומן אישי במרחב — בדיקה מקומית");root.className="palma-disclosure";
 const panel=el("div"),form=el("form"),notice=el("p"),list=el("div"),review=el("div"),splitHost=el("div"),adjustHost=el("div");
 notice.setAttribute("role","status");root.append(summary,panel);panel.append(el("p","נתוני בדיקה בלבד. הזנה ותצוגה בשעון ירושלים. התנגשויות נבדקות ביומן האישי בלבד. זמינות עמיתים נבדקת בנפרד ובהסכמה. חגים ויומנים חיצוניים אינם נבדקים."),form,review,notice,splitHost,adjustHost,list);
 host.replaceChildren(root);
 let disposed=false,epoch=0,operation=0,listEpoch=0,controller=null,listController=null,working=false,pending=null,prepared=null,split=null,adjust=null;
 const valid=()=>!disposed&&current()&&root.isConnected&&root.open&&!doc.hidden;
 const editing=()=>!!(split?.busy()||adjust?.busy());
 function clearEditors(){split?.dispose();adjust?.dispose();split=adjust=null;splitHost.replaceChildren();adjustHost.replaceChildren();}
 const button=(label,fn)=>{const b=el("button",label);b.type="button";b.addEventListener("click",fn);return b;};
 function field(label,type){const l=el("label",label),input=el("input");input.type=type;input.required=true;l.append(input);const row=el("p");row.append(l);form.append(row);return input;}
 const title=field("כותרת סינתטית","text");title.maxLength=240;title.autocomplete="off";
 const start=field("התחלה (שעון ירושלים)","datetime-local"),end=field("סיום (שעון ירושלים)","datetime-local");start.step=end.step="60";
 for(const input of [start,end]){input.min="1900-01-02T00:00";input.max="2099-12-30T23:59";}
 function wallField(input,key,label){
  const row=el("p"),choiceLabel=el("label",label),choice=el("select"),message=el("p");
  message.id="calendar-wall-"+key+"-message";message.setAttribute("aria-live","polite");message.className="muted";message.hidden=true;
  input.setAttribute("aria-describedby",message.id);choice.setAttribute("aria-label",label);choice.setAttribute("aria-describedby",message.id);choiceLabel.append(choice);row.append(choiceLabel);row.hidden=true;choice.disabled=true;
  input.closest("p").after(row,message);
  let previous=null,candidates=[];
  function sync(){
   if(previous!==input.value){
    previous=input.value;candidates=jerusalemWallCandidates(previous);choice.replaceChildren();
    if(candidates.length>1){const prompt=el("option","בחרו את מופע השעה");prompt.value="";choice.append(prompt);
     for(const [i,c] of candidates.entries()){const option=el("option",(i===0?"מופע ראשון":i===1?"מופע שני":"מופע "+(i+1))+" ("+c.offset+")");option.value=c.instant;choice.append(option);}
    }
   }
   const ambiguous=candidates.length>1;row.hidden=!ambiguous;choice.required=ambiguous;choice.disabled=working||!ambiguous;
   const selected=ambiguous?candidates.find(c=>c.instant===choice.value):candidates[0];
   const error=!input.value?"":!candidates.length?"השעה אינה קיימת או שהתאריך אינו נתמך. יש לבחור מועד אחר.":ambiguous&&!selected?"השעה מופיעה פעמיים. בחרו את המופע הרצוי.":"";
   input.setCustomValidity(error);message.textContent=error;message.hidden=!error;
   if(error)input.setAttribute("aria-invalid","true");else input.removeAttribute("aria-invalid");
   return selected?.instant??null;
  }
  return {sync,choice};
 }
 const startWall=wallField(start,"start","מופע שעת ההתחלה"),endWall=wallField(end,"end","מופע שעת הסיום");
 const before=field("מרווח לפני (דקות)","number"),after=field("מרווח אחרי (דקות)","number");
 for(const input of [before,after]){input.min="0";input.max="120";input.step="1";input.value="0";}
 const day=el("input");day.type="date";day.required=true;const dl=el("label","יום לתצוגה (שעון ירושלים)");dl.append(day);
 const now=new Date();day.value=jerusalemDay(now);const base=day.value;start.value=base+"T09:00";end.value=base+"T09:45";
 const check=el("button","בדיקת התנגשויות");check.type="submit";check.className="primary";form.append(check);
 panel.insertBefore(dl,splitHost);const reload=button("טען יומן ליום הנבחר",()=>void refresh());panel.insertBefore(reload,splitHost);
 const localFmt=new Intl.DateTimeFormat("he-IL",{dateStyle:"short",timeStyle:"short",timeZone:"Asia/Jerusalem",hourCycle:"h23"});
 const localInstant=v=>localFmt.format(new Date(v))+" ("+jerusalemClock(v,{offset:true}).split(" ")[1]+")";
 function resolveWindow(){return {s:startWall.sync(),e:endWall.sync()};}
 function payload(){const {s,e}=resolveWindow();if(!form.reportValidity())return null;const b=Number(before.value),a=Number(after.value),t=title.value.trim();
 if(!s||!e||e<=s||!t||!Number.isInteger(b)||!Number.isInteger(a)||b<0||a<0||b>120||a>120)return null;return {workspace,title:t,start:s,end:e,before:b,after:a};}
 function invalidate(){epoch++;controller?.abort();controller=null;prepared=null;review.replaceChildren();notice.textContent="";}
 for(const input of [title,start,end,before,after])input.addEventListener("input",()=>{invalidate();if(input===start||input===end)resolveWindow();});
 for(const wall of [startWall,endWall])wall.choice.addEventListener("change",()=>{invalidate();resolveWindow();});
 resolveWindow();
 function setWorking(v){working=v;check.disabled=v;for(const i of [title,start,end,before,after])i.disabled=v;resolveWindow();}
 async function refresh(){
  if(!valid()||!day.value||editing())return;clearEditors();const requested=day.value,t=++listEpoch;splitHost.dataset.day=requested;listController?.abort();const c=new AbortController();listController=c;
  const range=jerusalemDayRange(requested);if(!range){list.replaceChildren(el("p","לא ניתן להציג יום זה בשעון ירושלים."));return;}const from=range.start,to=range.end;
  list.replaceChildren(el("p","טוען יומן"));
  try{const r=await api("/api/calendar-list",{workspace,start:from,end:to},c.signal);if(!valid()||t!==listEpoch||day.value!==requested)return;
   if(!Array.isArray(r?.items))throw Error();list.replaceChildren();
   if(!r.items.length)list.append(el("p","אין אירועים אישיים במרחב ביום זה."));
   for(const event of r.items){const row=el("section");row.className="panel";row.append(semanticLabel(doc,"appointment",event.title,{tag:"p"}),el("p",localInstant(event.starts_at)+" - "+localInstant(event.ends_at)+" · שעון ירושלים"));
    const cancel=button("ביטול אירוע",()=>{if(!valid()||working||editing())return;const actions=el("div");actions.append(el("p","לבטל את האירוע ביומן המקומי?"),button("אישור ביטול",async()=>{if(!valid()||working||editing())return;const cancelEpoch=epoch,op=++operation;setWorking(true);try{await api("/api/calendar-cancel",{workspace,event:event.id,confirmed:true});if(valid()&&epoch===cancelEpoch){invalidate();notice.textContent="הביטול נבדק מחדש ביומן.";await refresh();}}catch{if(valid()&&epoch===cancelEpoch)notice.textContent="הביטול לא אומת.";}finally{if(valid()&&op===operation)setWorking(false);}}),button("חזרה",()=>{actions.remove();cancel.disabled=false;}));row.append(actions);cancel.disabled=true;});row.append(cancel);list.append(row);
   }
   if(r.truncated)list.append(el("p","מוצגים עד 50 אירועים; זו אינה רשימה מלאה."));
   else if(r.coverage==="own_workspace_calendar_only"&&day.value===requested){
    const context={workspace,items:r.items,day:requested,api,onReload:message=>{invalidate();availability.clearQuery();notice.textContent=message;void refresh();}};
    split=mountConnectedSplit(splitHost,{...context,current:()=>valid()&&!working&&!adjust?.busy()&&day.value===requested});
    adjust=mountConnectedAdjustment(adjustHost,{...context,current:()=>valid()&&!working&&!split?.busy()&&day.value===requested});
   }
  }catch{if(valid()&&t===listEpoch&&day.value===requested)list.replaceChildren(el("p","לא ניתן לאמת את היומן."));}
 }
 day.addEventListener("change",()=>{if(editing()){day.value=splitHost.dataset.day;return;}void refresh();});
 form.addEventListener("submit",async e=>{
  e.preventDefault();if(!valid()||working||editing())return;const p=payload();if(!p){notice.textContent="יש לבדוק את פרטי המועד.";return;}
  invalidate();const t=epoch,c=new AbortController();controller=c;setWorking(true);
  try{const r=await api("/api/calendar-preview",p,c.signal);if(!valid()||t!==epoch||c.signal.aborted)return;
   if(!Number.isInteger(r?.count)||r.count<0||!/^([a-f0-9]{64})$/.test(r.revision))throw Error();
   const key=JSON.stringify(p);if(!pending||pending.key!==key)pending={key,request:crypto.randomUUID()};
   prepared={p,revision:r.revision,request:pending.request};const ticket=prepared;
   review.append(el("p",localInstant(p.start)+" - "+localInstant(p.end)+" · שעון ירושלים"),el("p",r.count?"נמצאו "+r.count+" התנגשויות ביומן האישי במרחב, כולל מרווחים.":"לא נמצאו התנגשויות ביומן האישי במרחב. זמינות חיצונית לא נבדקה."));
   const ack=el("input");ack.type="checkbox";if(r.count){const l=el("label","אני מאשר חפיפה ביומן האישי");l.prepend(ack);review.append(l);}
   const commit=button("שמירת אירוע בדיקה",async()=>{
    if(!valid()||working||editing()||prepared!==ticket||r.count&&!ack.checked)return;
    const op=++operation;setWorking(true);commit.disabled=true;
    try{const result=await api("/api/calendar-record",{...ticket.p,request:ticket.request,revision:ticket.revision,acceptOverlap:ack.checked});
     if(!valid()||prepared!==ticket)return;
     if(result?.status==="created"||result?.status==="existing"){pending=null;invalidate();notice.textContent="האירוע נשמר ביומן המקומי.";day.value=jerusalemDay(p.start);await refresh();}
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
 const availability=mountAvailability(panel,{workspace,api,current:valid,localFmt,window:()=>{
  const {s,e}=resolveWindow();const b=Number(before.value),a=Number(after.value);
  if(!s||!e||e<=s||!Number.isInteger(b)||!Number.isInteger(a)||b<0||a<0||b>120||a>120||Date.parse(e)-Date.parse(s)>86400000)return null;
  return {start:new Date(Date.parse(s)-b*60000).toISOString(),end:new Date(Date.parse(e)+a*60000).toISOString()};
 }});
 for(const input of [start,end,before,after])input.addEventListener("input",availability.clearQuery);
 for(const wall of [startWall,endWall])wall.choice.addEventListener("change",availability.clearQuery);
 function hide(){if(!root.open||doc.hidden){availability.suspend();clearEditors();invalidate();operation++;listEpoch++;listController?.abort();list.replaceChildren();setWorking(false);}else if(root.open&&!doc.hidden)void refresh();}
 root.addEventListener("toggle",()=>{if(root.open&&!doc.hidden)void refresh();else hide();});
 doc.addEventListener("visibilitychange",hide);
 return ()=>{disposed=true;clearEditors();availability.dispose();invalidate();listEpoch++;listController?.abort();doc.removeEventListener("visibilitychange",hide);host.replaceChildren();};
}

// Availability is a read-only planning hint, never a reservation of somebody else's calendar.
const actorId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function availabilitySummary(response,actors,range){
 if(response?.coverage!=="consented_internal_workspace_calendars_only"||!Array.isArray(response.participants)||response.participants.length!==actors.length)throw Error("Invalid availability projection");
 const start=Date.parse(range.start),end=Date.parse(range.end);
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw Error("Invalid window");
 const rows=actors.map((actor,i)=>{
  const p=response.participants[i];
  if(p?.actor!==actor||!["known","unknown"].includes(p.state)||!Array.isArray(p.busy)||p.busy.length>200)throw Error("Invalid participant projection");
  if(p.state==="unknown"){if(p.busy.length)throw Error("Unknown participant includes data");return {state:"unknown",busy:[]};}
  const busy=p.busy.map(x=>{
   const a=Date.parse(x.start),b=Date.parse(x.end);
   if(!Number.isFinite(a)||!Number.isFinite(b)||a<start||b>end||a>=b)throw Error("Invalid busy interval");
   return {start:a,end:b};
  });
  return {state:busy.length?"busy":"clear",busy};
 });
 return {rows,state:rows.some(x=>x.state==="busy")?"conflict":rows.some(x=>x.state==="unknown")?"unknown":"clear",partial:rows.some(x=>x.state==="unknown")};
}
function mountAvailability(parent,{workspace,api,current,localFmt,window}){
 const doc=parent.ownerDocument,el=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const root=el("details");root.className="palma-disclosure";root.append(el("summary","זמינות משותפת והרשאות — בדיקה מקומית"));
 const body=el("div"),result=el("div"),grants=el("div"),status=el("p");result.setAttribute("role","status");status.setAttribute("role","status");
 root.append(body);parent.append(root);
 const btn=(label,fn)=>{const b=el("button",label);b.type="button";b.addEventListener("click",fn);return b;};
 const field=(label,type)=>{const l=el("label",label),e=el("input");e.type=type;l.append(e);body.append(l);return e;};
 body.append(el("p","שיתוף חלונות תפוסים בלבד, ללא שמות פגישות או פרטי תיק. החלונות עשויים לחשוף דפוסי זמן. הבדיקה אינה הזמנה, שריון או אישור זמינות מכל היומנים."));
 body.append(el("h4","בדיקת משתתפים למועד שנבחר למעלה"));
 const people=field("מזהי משתתפים לבדיקה, מופרדים בפסיקים (UUID)","text");people.maxLength=400;people.autocomplete="off";people.spellcheck=false;
 let queryEpoch=0,grantEpoch=0,queryController=null,grantController=null,expiry=null,disposed=false,writing=false;
 const valid=()=>!disposed&&current()&&root.open&&root.isConnected&&!doc.hidden;
 const clearQuery=()=>{queryEpoch++;queryController?.abort();queryController=null;clearTimeout(expiry);expiry=null;result.replaceChildren();query.disabled=false;};
 const query=btn("בדוק זמינות משותפת",async()=>{
  if(!valid())return;clearQuery();
  const actors=people.value.split(",").map(x=>x.trim().toLowerCase()),range=window();
  if(!range||actors.length>10||actors.some(x=>!actorId.test(x))||new Set(actors).size!==actors.length){result.textContent="יש להזין מועד תקין ועד 10 מזהי בדיקה ייחודיים.";return;}
  const t=queryEpoch,c=new AbortController();queryController=c;query.disabled=true;result.textContent="בודק זמינות מורשית";
  try{
   const r=await api("/api/calendar-freebusy",{workspace,actors,...range},c.signal);if(!valid()||t!==queryEpoch)return;
   const summary=availabilitySummary(r,actors,range);result.replaceChildren();
   result.append(el("strong",summary.state==="conflict"?"נמצאה התנגשות בחלון המבוקש":summary.state==="unknown"?"לא ניתן לאמת זמינות משותפת":"לא נמצאה תפוסה ביומני Palma שנבדקו"));
   if(summary.partial)result.append(el("p","חלק מהמשתתפים לא נבדקו. אין להסיק שהם פנויים."));
   for(const [i,row] of summary.rows.entries()){
    result.append(el("p","משתתף "+(i+1)+" · "+(row.state==="unknown"?"זמינות לא ידועה":row.state==="busy"?"תפוס":"אין תפוסה בחלון שנבדק")));
    for(const b of row.busy)result.append(el("p",localFmt.format(new Date(b.start))+" – "+localFmt.format(new Date(b.end))+" · תפוס"));
   }
   result.append(el("p","זמינות רגעית ביומנים פנימיים, כולל מרווחים. בדקו שוב לפני תיאום."));
   expiry=setTimeout(()=>{if(valid()&&t===queryEpoch){clearQuery();result.textContent="תוקף תצוגת הזמינות פג. נדרשת בדיקה חוזרת.";}},30000);
  }catch{if(valid()&&t===queryEpoch)result.textContent="הזמינות לא אומתה.";}
  finally{if(valid()&&t===queryEpoch)query.disabled=false;}
 });
 people.addEventListener("input",clearQuery);body.append(query,result,el("h4","הרשאות לזמינות שלי"));
 const viewer=field("מזהה עמית מורשה (UUID)","text");viewer.maxLength=36;viewer.autocomplete="off";viewer.spellcheck=false;
 const days=field("תוקף בימים (1–30)","number");days.min="1";days.max="30";days.step="1";days.value="7";
 const consent=el("input");consent.type="checkbox";const consentLabel=el("label"," אני מאשר שעמית זה יראה חלונות תפוסים ביומן האישי במרחב הנוכחי עד תום התוקף או ביטול ההרשאה.");consentLabel.prepend(consent);body.append(consentLabel);
 const grant=btn("הענק הרשאת זמינות",async()=>{
  if(!valid()||writing||!consent.checked)return;
  const id=viewer.value.trim().toLowerCase(),d=Number(days.value);
  if(!actorId.test(id)||!Number.isInteger(d)||d<1||d>30){status.textContent="יש להזין מזהה תקין ותוקף בין 1 ל־30 ימים.";return;}
  writing=true;grant.disabled=true;const t=grantEpoch;consent.checked=false;
  try{const r=await api("/api/calendar-grant-availability",{workspace,viewer:id,days:d,confirmed:true});if(!valid()||t!==grantEpoch)return;if(typeof r!=="string"||!actorId.test(r))throw Error();viewer.value="";status.textContent="ההרשאה נוצרה.";await refreshGrants();}
  catch{if(valid()&&t===grantEpoch)status.textContent="מתן ההרשאה לא אומת. רענן את רשימת ההרשאות.";}
  finally{writing=false;if(valid())grant.disabled=!consent.checked;}
 });
 grant.disabled=true;consent.addEventListener("change",()=>{grant.disabled=writing||!consent.checked;});for(const e of [viewer,days])e.addEventListener("input",()=>{consent.checked=false;grant.disabled=true;});
 async function refreshGrants(){
  if(!valid())return;const t=++grantEpoch;grantController?.abort();const c=new AbortController();grantController=c;grants.textContent="טוען הרשאות";
  try{
   const r=await api("/api/calendar-availability-grants",{workspace},c.signal);if(!valid()||t!==grantEpoch)return;
   if(!Array.isArray(r?.items)||r.items.length>50)throw Error();
   grants.replaceChildren();if(!r.items.length)grants.append(el("p","אין הרשאות פעילות."));
   for(const g of r.items){
    if(!actorId.test(g.id)||!actorId.test(g.viewer_id)||!Number.isFinite(Date.parse(g.expires_at)))throw Error();
    const row=el("div"),cancel=btn("בטל הרשאה",()=>{
     if(!valid()||writing)return;cancel.disabled=true;
     const confirm=btn("אישור ביטול הרשאה",async()=>{
      if(!valid()||writing)return;writing=true;confirm.disabled=true;const ticket=grantEpoch;
      try{const r=await api("/api/calendar-revoke-availability",{workspace,grant:g.id,confirmed:true});if(!valid()||ticket!==grantEpoch)return;if(typeof r!=="boolean")throw Error();status.textContent=r?"ההרשאה בוטלה.":"ההרשאה אינה פעילה.";await refreshGrants();}
      catch{if(valid()&&ticket===grantEpoch)status.textContent="ביטול ההרשאה לא אומת. יש לרענן.";}
      finally{writing=false;if(valid())grant.disabled=!consent.checked;}
     });
     const back=btn("חזרה",()=>{confirm.remove();back.remove();cancel.disabled=false;});row.append(confirm,back);
    });
    row.append(el("p",g.viewer_id+" · עד "+localFmt.format(new Date(g.expires_at))),cancel);grants.append(row);
   }
   if(r.truncated)grants.append(el("p","מוצגות עד 50 הרשאות."));
  }catch{if(valid()&&t===grantEpoch)grants.textContent="לא ניתן לאמת הרשאות.";}
 }
 body.append(grant,btn("רענן הרשאות פעילות",()=>void refreshGrants()),status,grants);
 function suspend(){clearQuery();grantEpoch++;grantController?.abort();grants.replaceChildren();status.textContent="";consent.checked=false;grant.disabled=true;}
 root.addEventListener("toggle",()=>{if(valid())void refreshGrants();else suspend();});
 return {clearQuery,suspend,dispose(){disposed=true;suspend();root.remove();}};
}
