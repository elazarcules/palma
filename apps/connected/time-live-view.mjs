import {timeProjection,timeDisplay,timeCommand,timeReceipt} from "/packages/design-system/time-live.mjs";
import {worktimeLabel} from "/packages/design-system/worktime.mjs";
// Local connected preview. Network on semantic actions, visibility/focus and 15s visible refresh only.
export function mountConnectedTime(host,{workspace,api,current}){
 const doc=host.ownerDocument,win=doc.defaultView,ns="http://www.w3.org/2000/svg";
 const el=(tag,t,cls)=>{const e=doc.createElement(tag);if(t!==undefined)e.textContent=t;if(cls)e.className=cls;return e;};
 const button=(label,fn,cls="quiet")=>{const b=el("button",label,cls);b.type="button";b.addEventListener("click",fn);return b;};
 let projection=null,closed=false,reading=false,busy=false,pending=null,controller=null,epoch=0;
 const valid=()=>!closed&&current()&&!doc.hidden;
 const root=el("section",undefined,"palma-time-dial"),head=el("div",undefined,"palma-time-dial-head");
 head.append(el("h2","שעון פעילות"),el("span","Palma Time · בדיקה מקומית","muted"));
 const face=el("div",undefined,"palma-time-dial-entry"),svg=doc.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 100 100");svg.setAttribute("class","palma-time-dial-face");svg.setAttribute("aria-hidden","true");
 const ticks=[];for(let i=0;i<60;i++){const t=doc.createElementNS(ns,"line");for(const [k,v] of Object.entries({x1:50,x2:50,y1:5,y2:i%5===0?14:10,transform:"rotate("+i*6+" 50 50)"}))t.setAttribute(k,v);if(i%5===0)t.classList.add("major");svg.append(t);ticks.push(t);}
 const readout=el("div",undefined,"palma-time-dial-readout"),clock=el("strong","—","palma-time-dial-clock"),state=el("span","טוען מצב","palma-time-dial-state");clock.dir="ltr";readout.append(el("span","פעילות ללא שיוך","muted"),clock,state);face.append(svg,readout);
 const actions=el("div",undefined,"palma-time-dial-actions"),main=button("התחל מדידה",()=>act({idle:"start",running:"pause",paused:"resume"}[projection?.state]),"primary"),stop=button("סיים מדידה",()=>act("finish")),retry=button("בדוק שוב",()=>pending?send():refresh());
 actions.append(main,stop,retry);const notice=el("p","","palma-time-dial-notice");notice.setAttribute("role","status");
 const drafts=el("div"),draftButton=button("הצג טיוטות מדידה",()=>void loadDrafts());root.append(head,face,actions,notice,draftButton,drafts);host.replaceChildren(root);
 function paint(){
  if(!valid()){root.hidden=true;clock.textContent="";state.textContent="";notice.textContent="";drafts.replaceChildren();for(const t of ticks)t.classList.remove("elapsed");return;}
  root.hidden=false;const d=timeDisplay(projection),k=d.state;root.dataset.state=k;clock.textContent=d.ms===null?"—":worktimeLabel(d.ms);
  const label={idle:"מוכן למדידה",running:"מדידה פעילה",paused:"בהשהיה",blocked:"פעילות פתוחה במרחב אחר",stale:"נדרש אימות מול השרת"}[k];
  const status=pending?"אישור פעולה ממתין":reading&&k==="stale"?"טוען מצב":label;if(state.textContent!==status)state.textContent=status;
  const title={idle:"התחל מדידה",running:"השהה פעילות",paused:"המשך פעילות"}[k]??"התחל מדידה";if(main.textContent!==title)main.textContent=title;
  main.disabled=!!pending||busy||reading||!["idle","running","paused"].includes(k);
  stop.hidden=!["running","paused"].includes(k);stop.disabled=!!pending||busy||reading;
  retry.disabled=busy||reading;retry.textContent=pending?"בדוק אישור פעולה":"רענן מצב";
  draftButton.disabled=busy||!!pending;
  const seconds=d.ms===null?0:Math.floor(d.ms/1000)%60;for(let i=0;i<ticks.length;i++)ticks[i].classList.toggle("elapsed",["running","paused"].includes(k)&&i<seconds);
 }
 async function refresh(){
  if(!valid()||reading||busy||pending)return;
  reading=true;const e=epoch,c=new AbortController();controller=c;paint();
  try{const raw=await api("/api/time-snapshot",{workspace},c.signal);if(valid()&&e===epoch){projection=timeProjection(raw);}}
  catch{if(valid()&&e===epoch){projection=null;notice.textContent="מצב השעון לא אומת. אין שינוי ברישום.";}}
  finally{if(controller===c)controller=null;reading=false;if(valid()&&e!==epoch)void refresh();else paint();}
 }
 function act(command){
  if(!valid()||busy||reading||pending||!command)return;
  try{pending=timeCommand(projection,command,crypto.randomUUID());void send();}
  catch{projection=null;paint();void refresh();}
 }
 async function send(){
  if(!valid()||busy||reading||!pending)return;
  const intent=pending,e=epoch;busy=true;paint();
  try{
   const r=await api("/api/time-command",{workspace,...intent});const outcome=timeReceipt(r,intent);
   if(closed||!current())return;
   pending=null;projection=null;
   if(valid()&&e===epoch)notice.textContent=outcome==="committed"?(intent.command==="finish"?(r.draft?"המדידה הסתיימה ונוצרה טיוטה.":"המדידה הסתיימה ללא זמן חיובי."):"הפעולה אושרה בשרת."):"מצב השעון השתנה או אינו זמין. יש לבחור פעולה מחדש.";
   drafts.replaceChildren();
  }catch{if(!closed&&current()){projection=null;if(valid())notice.textContent="אישור הפעולה לא התקבל. אפשר לבדוק שוב את אותה פעולה.";}}
  finally{busy=false;paint();if(valid()&&!pending)void refresh();}
 }
 async function loadDrafts(){
  if(!valid()||busy||pending)return;const e=epoch;draftButton.disabled=true;
  try{const rows=await api("/api/time-drafts",{workspace});if(!valid()||epoch!==e)return;
   if(!Array.isArray(rows)||rows.some(r=>r.state!=="draft"||!Number.isSafeInteger(r.raw_ms)||r.raw_ms<=0))throw Error();
   drafts.replaceChildren(el("p",rows.length?"טיוטות אחרונות · ללא שיוך או חיוב":"אין טיוטות מדידה"));
   for(const r of rows){const line=el("p"),value=el("b",worktimeLabel(r.raw_ms));value.dir="ltr";line.append(value,doc.createTextNode(" · ממתין לסקירה"));drafts.append(line);}
  }catch{if(valid()&&epoch===e)drafts.replaceChildren(el("p","לא ניתן לאמת את הטיוטות."));}
  finally{paint();}
 }
 function visibility(){epoch++;projection=null;controller?.abort();paint();if(valid()&&!pending)void refresh();}
 function focus(){if(valid()&&!pending)void refresh();}
 doc.addEventListener("visibilitychange",visibility);win.addEventListener("focus",focus);
 const tick=win.setInterval(paint,1000),poll=win.setInterval(()=>{if(valid()&&!pending)void refresh();},15000);
 paint();void refresh();
 return ()=>{closed=true;epoch++;controller?.abort();win.clearInterval(tick);win.clearInterval(poll);doc.removeEventListener("visibilitychange",visibility);win.removeEventListener("focus",focus);pending=null;projection=null;host.replaceChildren();};
}
