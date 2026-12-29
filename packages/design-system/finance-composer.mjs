// @palma-gap finance.document-issuance
// @palma-gap finance.tax-allocation
// @palma-gap finance.signature-delivery
import {createActionSurface,mountExecuteFrame} from "./surface-controller.mjs";
import {motionEnter,cancelEnter} from "./flow.mjs";
import {FINANCE_INTENTS,DEMO_OUTCOMES,newFinanceDraft,financeDraft,parseDemoAgorot,formatDemoAgorot,draftImpact,financeActionGuide} from "./finance-draft.mjs";
// Shared local synthetic composer; each mount owns its drafts, no cross-route persistence.
export function mountFinanceComposer(root,{allowed=()=>true,family="finance",idPrefix="pf-action",onReview=null}={}){
 const doc=root.ownerDocument,drafts=new Map();
 let activeKey=null,disposed=false,context="";
 const el=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const button=(label,fn,cls="quiet")=>{const b=el("button",label,cls);b.type="button";b.addEventListener("click",()=>{if(!disposed&&allowed()&&root.isConnected)fn();});return b;};
 const dialog=el("dialog",undefined,"palma-action-dialog"),panel=el("section",undefined,"palma-action-panel");
 const tools=el("div",undefined,"palma-action-tools"),expand=el("button","הרחבת משטח","quiet"),close=el("button","סגירת המחשה","quiet");
 expand.type=close.type="button";expand.classList.add("palma-action-grip");tools.append(expand,close);
 const title=el("h2");title.id=idPrefix+"-title";title.tabIndex=-1;dialog.setAttribute("aria-labelledby",title.id);
 const {content,dock}=mountExecuteFrame(panel,tools,title);dialog.append(panel);root.append(dialog);
 const actionSurface=createActionSurface({dialog,panel,expand,close,family,allowed:()=>!disposed&&allowed()&&root.isConnected,onClose:()=>{cancelEnter(content);activeKey=null;content.replaceChildren();dock.replaceChildren();title.textContent="";}});
 function openDraft(intent,trigger,{key=intent,contextLabel=""}={}){
  if(!FINANCE_INTENTS.includes(intent)||!allowed()||disposed||dialog.open||typeof key!=="string")return false;
  const existing=drafts.get(key);if(existing&&existing.intent!==intent)return false;
  activeKey=key;if(!existing)drafts.set(key,newFinanceDraft(intent));context=contextLabel;
  drawDraft();if(actionSurface.open(trigger)){title.focus({preventScroll:true});return true;}
  activeKey=null;content.replaceChildren();dock.replaceChildren();title.textContent="";return false;
 }
 function update(action,value){if(!activeKey||!allowed()||disposed)return;const previous=drafts.get(activeKey),next=financeDraft(previous,action,value);drafts.set(activeKey,next);cancelEnter(content);drawDraft();title.focus({preventScroll:true});if(previous.stage!==next.stage)motionEnter(content,next.stage==="result"?"result":"context");if(previous.stage==="draft"&&next.stage==="review")onReview?.(parseDemoAgorot(next.amount));}
 function drawDraft(){
  if(!activeKey)return;
  const state=drafts.get(activeKey);title.textContent="תצוגת אשף - "+({"הכנת חשבונית":"חשבונית מס","בקשת תשלום":"חשבון עסקה / דרישת תשלום"}[state.intent]??state.intent);content.replaceChildren();dock.replaceChildren();content.dataset.stage=state.stage;
  content.append(el("p","טיוטה סינתטית בלבד · לא משויכת ללקוח, תיק או ישות מנפיקה אמיתיים.","pf-notice"));if(state.intent==="חשבונית עצמית")content.append(el("p","להמחשה בלבד. חשבונית עצמית מחייבת בדיקת עילת החיוב והדרישות החלות עם רואה חשבון; אין הפקה בדמו.","muted"));if(["חשבונית מס/קבלה","קבלה"].includes(state.intent))content.append(el("p","במערכת מחוברת נדרש אימות פרטי התקבול לפני הפקה.","muted"));if(context)content.append(el("p",context,"muted"));
  const stage=el("p",state.stage==="draft"?"1 / 3 · טיוטה":state.stage==="review"?"2 / 3 · סקירה":"3 / 3 · תוצאה מדומה","muted");stage.setAttribute("role","status");content.append(stage);
  if(state.stage==="draft"){
   const guide=financeActionGuide(state.intent);
   if(guide){const example=el("section",undefined,"pf-action-example");example.setAttribute("aria-label","מתי משתמשים");example.append(el("h3","לדוגמה"),el("p",guide.example),el("p",guide.difference,"muted"));content.append(example);}
   const label=el("label","סכום דוגמה (₪)"),input=el("input");input.type="text";input.inputMode="decimal";input.enterKeyHint="next";input.maxLength=10;input.autocomplete="off";input.dir="ltr";input.value=state.amount;label.append(input);
   const error=el("p","יש להזין סכום חיובי עם עד שתי ספרות עשרוניות.","pf-draft-error");error.id=idPrefix+"-error";input.setAttribute("aria-describedby",error.id);
   const review=button("סקירת טיוטה",()=>update("review"),"primary");
   const validate=()=>{const invalid=parseDemoAgorot(input.value)===null;review.disabled=invalid;error.hidden=!invalid||!input.value;input.setAttribute("aria-invalid",String(invalid&&!!input.value));};
   input.addEventListener("input",()=>{if(!allowed()||disposed||!activeKey)return;drafts.set(activeKey,financeDraft(drafts.get(activeKey),"edit",input.value));validate();});
   input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();if(!review.disabled)review.click();}});
   content.append(label,error);dock.append(review);validate();
  }else if(state.stage==="review"){
   const amount=el("strong",formatDemoAgorot(parseDemoAgorot(state.amount))+" ₪","pf-draft-amount");amount.dir="ltr";
   content.append(el("p","סכום דוגמה לסקירה"),amount);
   const impact=el("section",undefined,"pf-impact");impact.setAttribute("aria-label","השפעת הפעולה");impact.append(el("h3","השפעת הפעולה"));
   const facts=el("dl",undefined,"palma-action-review-facts");for(const [label,value] of draftImpact(state)){const row=el("div");row.append(el("dt",label),el("dd",value));facts.append(row);}impact.append(facts,el("p","במוצר המחובר התצוגה תחושב בשרת לפני אישור. בדמו אין מספור, הפקה, חיוב או שליחה.","muted"));content.append(impact);
   const label=el("label","תרחיש בדיקה"),select=el("select");for(const [value,text] of [["success","הצלחה מדומה"],["failure","כשל מדומה"],["unknown","מצב לא ידוע"],["cancel","ביטול מדומה"]]){const option=el("option",text);option.value=value;select.append(option);}label.append(select);content.append(label);dock.append(button("הצגת תוצאה מדומה",()=>update("simulate",select.value),"primary"),button("חזרה לעריכה",()=>update("back")));
  }else{
   const result=el("p",DEMO_OUTCOMES[state.outcome],"pf-draft-result");result.setAttribute("role","status");content.append(result);
  }
  dock.append(button("איפוס טיוטה",()=>update("reset")));
 }
 function destroy(){if(disposed)return;disposed=true;actionSurface.destroy();drafts.clear();activeKey=null;context="";content.replaceChildren();dock.replaceChildren();dialog.remove();}
 return Object.freeze({open:openDraft,close:actionSurface.close,destroy});

}
