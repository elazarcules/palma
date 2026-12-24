import {semanticIcon,decorateAction} from "./packages/design-system/symbols.mjs";
import {conversationInput} from "./packages/design-system/conversation.mjs";
// Synthetic UX only. No transport, model, customer data or persistent browser storage.
const scopes=["personal","firm"], validScope=s=>scopes.includes(s);
const clone=v=>structuredClone(v);
export function createCommunication(){
 const map=new Map(),chats=new Map(),visited=new Set();let seq=0;
 const threadKey=(s,id)=>JSON.stringify([s,id]);
 return Object.freeze({
  firstTools(s){if(!validScope(s)||visited.has(s))return false;visited.add(s);return true;},
  messages(s,seed){if(!validScope(s)||!seed?.id)return [];const k=threadKey(s,seed.id);if(!map.has(k))map.set(k,[{id:"initial",role:"peer",text:seed.detail}]);return clone(map.get(k));},
  send(s,seed,text,reply,attachment,data){if(!validScope(s)||!seed?.id||typeof text!=="string"||text.length>1000||(!text.trim()&&!attachment))return null;
   const k=threadKey(s,seed.id);this.messages(s,seed);const rows=map.get(k);if(rows.length>=100||reply&&!rows.some(m=>m.id===reply))return null;
   const doc=attachment?data.documents.find(d=>d.id===attachment):null;if(attachment&&!doc)return null;
   const entry={id:"m"+(++seq),role:"self",text:text.trim(),reply:reply??null,attachment:doc?{id:doc.id,matter:doc.matter}:null};rows.push(entry);return clone(entry);
  },
  chat(s,m){return validScope(s)?clone(chats.get(threadKey(s,m??null))??[]):[];},
  chatHistory(s,data){
   if(!validScope(s))return [];
   return [...chats].flatMap(([k,rows])=>{
    const [scope,matter]=JSON.parse(k);if(scope!==s||!rows.length)return [];
    const context=matter===null?null:data.matters.find(m=>m.id===matter);if(matter!==null&&!context)return [];
    return [{matter,title:context?.title??"שיחה במרחב",last:rows.at(-1).q,count:rows.length,order:rows.at(-1).id}];
   }).sort((a,b)=>b.order-a.order).map(({order,...entry})=>entry);
  },
  ask(s,m,text,data){if(!validScope(s)||typeof text!=="string"||!text.trim()||text.length>400||m!==null&&!data.matters.some(x=>x.id===m))return false;
   const k=threadKey(s,m),rows=chats.get(k)??[];if(rows.length>=30)return false;
   const q=text.trim(),n=q.replace(/[?؟.]+$/,"").trim(),byMatter=x=>m===null||x.matter===m;
   let answer,items=[],proposal=null;
   if(["משימות פתוחות","הצג משימות פתוחות","מה המשימות הפתוחות"].includes(n)){answer="משימות פתוחות בהקשר הנבחר (נתוני דמה):";items=data.tasks.filter(x=>byMatter(x)&&!x.done).map(x=>x.title);}
   else if(["מסמכים בתיק","הצג מסמכים","אילו מסמכים קיימים"].includes(n)){answer="מסמכים בהקשר הנבחר (נתוני דמה):";items=data.documents.filter(byMatter).map(x=>x.title);}
   else if(["תיקים פעילים","הצג תיקים פעילים"].includes(n)){answer="תיקים פעילים בהקשר הנבחר (נתוני דמה):";items=data.matters.filter(x=>(m===null||x.id===m)&&x.status==="פעיל").map(x=>x.title);}
   else if(["הכנת חשבונית","הכן טיוטת חשבונית","בקשת תשלום","הכן בקשת תשלום"].includes(n)){
    const intent=["הכנת חשבונית","הכן טיוטת חשבונית"].includes(n)?"הכנת חשבונית":"בקשת תשלום";
    proposal={kind:"finance-draft",intent};answer="אפשר לפתוח טיוטת דוגמה מובנית ולערוך אותה ידנית. לא תבוצע פעולה אוטומטית.";
   }
   else answer="אין עדיין מנוע AI פעיל. אפשר לבחור אחת מהשאילתות המובנות או לפתוח תוצר דמה להשוואה ועריכה.";
   rows.push({id:++seq,q,answer,items,proposal,matched:answer.startsWith("אין עדיין")===false});chats.set(k,rows);return true;
  },
  reset(s){if(!validScope(s))return;for(const k of [...map.keys()])if(JSON.parse(k)[0]===s)map.delete(k);for(const k of [...chats.keys()])if(JSON.parse(k)[0]===s)chats.delete(k);visited.delete(s);}
 });
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(text,fn,cls="quiet")=>{const b=el("button",text,cls);b.type="button";b.addEventListener("click",fn);return b;};
function livingIcon(kind){const svg=semanticIcon(document,kind);svg.classList.add("palma-living-icon");svg.dataset.kind=kind;return svg;}
export function mountTools(root,{allowed,open,welcome,reset,first}){
 const grid=el("div",undefined,"palma-tools-grid palma-template-grid");if(first)grid.dataset.enter="once";
 const defs=[["sheilta","שאילתא · תצוגת דוגמה","שיחה, מקורות, השוואה ותוצרי עבודה"],["docs","מסמכים והשוואה","גרסאות, סעיפים ושינויים"],["time","זמן ומועדים","יומן, ארבע שכבות זמן ורישום שעות"],["finance","כספים · תצוגת דוגמה","חיובים, הוצאות ותצוגת תהליכים"],["inbox","קליטת מסמכים","טיוטות נכנסות, שיוך ותיוק"],["tasks","משימות","סקירה והשלמת פעולות"],["help","הדרכה","התנסות במסלולי העבודה"],["settings","הגדרות חוויה","תנועה, נראות, פרטיות ומשוב"],["history","היסטוריית פעולות","סקירה וחזרה לפעולות בדמו"]];
 for(const [kind,title,desc] of defs){const card=el("article",undefined,"row-item palma-tool-card palma-template-tile");card.dataset.tool=kind;const body=el("div",undefined,"palma-tool-body");body.append(livingIcon(kind),el("h3",title),el("p",desc,"muted"));const b=button("פתיחת "+title,()=>{if(allowed())open(kind);},kind==="sheilta"?"primary":"quiet");b.classList.add("palma-tile-action");b.setAttribute("aria-label","פתיחת "+title);decorateAction(b,{kind:kind==="sheilta"?"primary":"secondary",symbol:"chevron"});card.append(body,b);grid.append(card);}
 const access=el("article",undefined,"row-item palma-tool-card palma-template-tile"),body=el("div",undefined,"palma-tool-body");body.append(livingIcon("welcome"),el("h3","Hi, Palma"),el("p","המחשת הרשמה והתחברות","muted"));const a=el("a","תצוגת מסך הכניסה","quiet");a.href=welcome;a.classList.add("palma-tile-action");access.append(body,a);grid.append(access);
 const lab=el("a","Palma Motion Lab · מעבדת תנועה","quiet");lab.href=new URL("./motion-lab.html",import.meta.url).href;lab.addEventListener("click",e=>{if(!allowed())e.preventDefault();});
 root.append(grid,lab,button("איפוס נתוני דמה במרחב",()=>{if(allowed())reset();}));
}
export function mountConversation(root,{scope,seed,store,data,allowed,back,openDocument,semanticLabel}){
 const wrap=el("section",undefined,"palma-dm-thread");root.append(wrap);let reply=null,attachment="";
 const valid=()=>allowed()&&wrap.isConnected;
 const title=el("div",undefined,"palma-dm-head");title.append(decorateAction(button("חזרה לשיחות",()=>{if(valid())back();}),{symbol:"back",iconOnly:true}),el("span","שיחה מקומית · לא נשלחת הודעה אמיתית","muted"));wrap.append(title);
 const log=el("div",undefined,"palma-dm-log");log.setAttribute("role","log");log.setAttribute("aria-label","הודעות בשיחה");wrap.append(log);
 const form=el("form",undefined,"palma-dm-composer"),input=el("textarea");input.rows=2;input.maxLength=1000;input.dir="auto";input.placeholder="כתיבת הודעה בדמו…";input.setAttribute("aria-label","כתיבת הודעה");const selection=el("select");selection.setAttribute("aria-label","צירוף מסמך דמה");const empty=el("option","ללא מסמך");empty.value="";selection.append(empty);for(const d of data.documents){const o=el("option",d.title);o.value=d.id;selection.append(o);}
 const replyLine=el("div",undefined,"palma-dm-reply");replyLine.hidden=true;const replyText=el("span");replyLine.append(replyText,button("ביטול תגובה",()=>{reply=null;replyLine.hidden=true;}));const status=el("p","","muted");status.setAttribute("role","status");const attachPanel=el("div",undefined,"palma-attachment-panel");attachPanel.hidden=true;attachPanel.append(selection);const attach=decorateAction(button("צירוף מסמך דמה",()=>{if(valid()){attachPanel.hidden=!attachPanel.hidden;attach.setAttribute("aria-expanded",String(!attachPanel.hidden));if(!attachPanel.hidden)selection.focus();}}),{symbol:"attach",iconOnly:true});attach.setAttribute("aria-expanded","false");const {row:line,send}=conversationInput(document,input,{sendLabel:"שליחה בדמו",leading:attach});send.disabled=true;const chip=el("div",undefined,"palma-attachment-chip");chip.hidden=true;const chipLabel=el("span");const remove=decorateAction(button("הסרת מסמך מצורף",()=>{if(!valid())return;attachment="";selection.value="";validate();input.focus();}),{kind:"tertiary",symbol:"close",iconOnly:true});chip.append(semanticIcon(document,"docs"),chipLabel,remove);form.append(replyLine,attachPanel,chip,line,status);wrap.append(form);
 let rendered=[];function draw({arrival=false}={}){if(!valid())return;const rows=store.messages(scope,seed);if(rendered.some((id,i)=>rows[i]?.id!==id)||rendered.length>rows.length){log.replaceChildren();rendered=[];}for(const m of rows.slice(rendered.length)){const item=el("article",undefined,"palma-dm-bubble");item.dataset.role=m.role;if(m.reply){const parent=rows.find(x=>x.id===m.reply);if(parent)item.append(el("small","בתגובה: "+parent.text.slice(0,100),"muted"));}if(m.text){const text=el("p",m.text);text.dir="auto";item.append(text);}if(m.attachment){const d=data.documents.find(d=>d.id===m.attachment.id&&d.matter===m.attachment.matter);if(d)item.append(button("מסמך מקושר: "+d.title,()=>{if(valid())openDocument(d);}));}
 const meta=el("div",undefined,"palma-message-meta");const sender=el("small",m.role==="self"?"אני":seed.title,"muted");meta.append(sender,decorateAction(button("תגובה",()=>{if(!valid())return;reply=m.id;replyText.textContent="תגובה ל: "+(m.text||"מסמך").slice(0,100);replyLine.hidden=false;input.focus();}),{kind:"tertiary",symbol:"reply",iconOnly:true}));item.append(meta);log.append(item);rendered.push(m.id);}if(arrival||rows.length===1)log.scrollTop=log.scrollHeight;}
 const validate=()=>{send.disabled=!input.value.trim()&&!attachment;chip.hidden=!attachment;chipLabel.textContent=attachment?selection.selectedOptions[0]?.textContent??"מסמך מצורף":"";};input.addEventListener("input",validate);selection.addEventListener("change",()=>{attachment=selection.value;validate();});form.addEventListener("submit",e=>{e.preventDefault();if(!valid())return;if(!store.send(scope,seed,input.value,reply,attachment,data)){status.textContent="יש להזין הודעה או לבחור מסמך. ייתכן שהגעת למגבלת הדמו.";return;}input.value="";selection.value="";attachment="";reply=null;replyLine.hidden=true;attachPanel.hidden=true;attach.setAttribute("aria-expanded","false");status.textContent="ההודעה נוספה להדגמה בלבד.";validate();draw({arrival:true});input.focus();});draw();
}
export function mountChat(root,{store,scope,matter,data,allowed,semanticLabel,draft="",openThread,onArrival,mountComposer}){
 const section=el("section",undefined,"panel palma-sheilta-chat");root.append(section);const head=el("div",undefined,"palma-chat-head");head.append(el("h2","שיחה עם שאילתא"),el("p",matter===null?"כלל המרחב":data.matters.find(x=>x.id===matter)?.title??"תיק לא זמין","palma-chat-context"),el("p","שאילתות מובנות על נתוני הדמה. אין מודל AI פעיל.","muted"));section.append(head);const history=el("details",undefined,"palma-chat-history palma-disclosure");const summary=el("summary","היסטוריית התכתבות");const historyList=el("div",undefined,"palma-chat-history-list");history.append(summary,historyList);section.append(history);
 const log=el("div",undefined,"palma-chat-log");log.setAttribute("role","log");log.setAttribute("aria-label","היסטוריית השיחה");section.append(log);
 const form=el("form",undefined,"palma-chat-composer"),input=el("textarea");input.setAttribute("aria-label","שאלה לשאילתא");input.placeholder="מה תרצה לבדוק?";input.rows=2;input.maxLength=400;input.dir="auto";input.value=draft.slice(0,400);const hints=el("div",undefined,"palma-chat-hints");
 const valid=()=>allowed()&&section.isConnected;
 const composer=mountComposer?.(section,{allowed:valid,family:"sheilta",idPrefix:"sheilta-action"});
 for(const q of ["משימות פתוחות","הצג מסמכים","תיקים פעילים","הכן טיוטת חשבונית","הכן בקשת תשלום"])hints.append(button(q,()=>{if(valid()){input.value=q;input.focus();}}));
 const {row:line,send}=conversationInput(document,input,{sendLabel:"בדיקה בדמו"});const status=el("p","","muted");status.setAttribute("role","status");form.append(hints,line,status);section.append(form);
 let renderedIds=[];
 function draw({arrival=false}={}){if(!valid())return;historyList.replaceChildren();const entries=store.chatHistory(scope,data);summary.textContent="היסטוריית התכתבות · "+entries.length;for(const entry of entries){const b=button(entry.title+" · "+entry.count,()=>{if(valid()&&openThread)openThread(entry.matter);});b.disabled=entry.matter===matter;b.append(el("small",entry.last,"muted"));historyList.append(b);}if(!entries.length)historyList.append(el("p","אין שיחות קודמות במרחב זה.","muted"));const rows=store.chat(scope,matter);if(renderedIds.length>rows.length||renderedIds.some((id,i)=>id!==rows[i]?.id)){log.replaceChildren();renderedIds=[];}let latest=null;for(const m of rows.slice(renderedIds.length)){const q=el("p",m.q,"palma-chat-question");q.dir="auto";const a=el("div",undefined,"palma-chat-answer");a.append(semanticLabel(document,"assistant","שאילתא · תשובה מובנית",{tag:"small"}),el("p",m.answer));if(m.items.length){const ul=el("ul");for(const item of m.items)ul.append(el("li",item));a.append(ul);}else if(m.matched&&!m.proposal)a.append(el("p","אין פריטים בהקשר זה.","muted"));if(m.proposal?.kind==="finance-draft"&&composer){const proposal=el("section",undefined,"palma-chat-proposal");proposal.append(el("h3",m.proposal.intent),el("p","הצעה בלבד · נדרשת סקירה ידנית","muted"));const trigger=button("פתיחת טופס דמה",()=>{if(valid())composer.open(m.proposal.intent,trigger,{key:String(m.id),contextLabel:"מקור: הצעה מובנית בשיחה הנוכחית"});});proposal.append(trigger);a.append(proposal);}log.append(q,a);renderedIds.push(m.id);latest=a;}if(arrival&&latest){try{onArrival?.(latest);}catch{ /* optional visual feedback never blocks conversation */ }}hints.hidden=rows.length>0;if(arrival||renderedIds.length)log.scrollTop=log.scrollHeight;}
 form.addEventListener("submit",e=>{e.preventDefault();if(!valid())return;if(!store.ask(scope,matter,input.value,data)){status.textContent="יש להזין שאלה או לאפס את נתוני הדמו.";return;}input.value="";status.textContent="";draw({arrival:true});input.focus();});draw();return ()=>composer?.destroy();
}
