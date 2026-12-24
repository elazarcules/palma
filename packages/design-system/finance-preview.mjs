import {glide,motionEnter,cancelMotion} from "./flow.mjs";
import {createActionSurface} from "./surface-controller.mjs";
import {FINANCE_INTENTS,DEMO_OUTCOMES,newFinanceDraft,financeDraft,parseDemoAgorot,formatDemoAgorot} from "./finance-draft.mjs";
// F1 synthetic preview: only local demo drafts, no financial records or external operations.
export function mountFinancePreview(host,{initial="overview",allowed=()=>true}={}){
 const doc=host.ownerDocument;
 const el=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const tabs=[["overview","סקירה"],["income","הכנסות וגבייה"],["expenses","הוצאות"],["period","דוחות ותקופות"]];
 const root=el("section",undefined,"pf-preview");root.setAttribute("aria-label","Palma Finance — תצוגת דוגמה");
 let current=tabs.some(([id])=>id===initial)?initial:"overview",composer=null,activeIntent=null,disposed=false;
 const drafts=new Map();
 const button=(label,fn,cls="quiet")=>{const b=el("button",label,cls);b.type="button";b.addEventListener("click",()=>{if(!disposed&&allowed()&&root.isConnected)fn();});return b;};
 function card(title,description){const s=el("section",undefined,"pf-card");s.append(el("h2",title));if(description)s.append(el("p",description,"muted"));return s;}
 function pair(parent,title,description,action){const r=el("div",undefined,"pf-row palma-template-row"),body=el("div");body.append(el("h3",title),el("p",description,"muted"));r.append(body);if(action)r.append(action);parent.append(r);}
 function go(id){if(!tabs.some(([key])=>key===id)||id===current&&!composer)return;actionSurface.close({restore:false});current=id;composer=null;render(true);}
 const future=(label="טרם זמין")=>el("span",label,"pf-future");
 const notice=el("p","תצוגת דוגמה בלבד · אין נתונים כספיים אמיתיים, הפקת מסמכים, חיובים או חיבור לספק.","pf-notice");
 const nav=el("nav",undefined,"pf-nav palma-glide-nav");nav.setAttribute("aria-label","ניווט כספים");
 const controls=new Map();for(const [id,label] of tabs){const b=button(label,()=>go(id),"quiet nav-button");b.dataset.financeTab=id;controls.set(id,b);nav.append(b);}
 const body=el("div",undefined,"pf-body");root.append(notice,nav,body);
 const dialog=el("dialog",undefined,"palma-action-dialog"),panel=el("section",undefined,"palma-action-panel");
 const tools=el("div",undefined,"palma-action-tools"),expand=el("button","הרחבת משטח","quiet"),close=el("button","סגירת המחשה","quiet");
 expand.type=close.type="button";expand.classList.add("palma-action-grip");tools.append(expand,close);
 const title=el("h2");title.id="pf-action-title";title.tabIndex=-1;dialog.setAttribute("aria-labelledby",title.id);
 const content=el("div",undefined,"palma-action-content");panel.append(tools,title,content);dialog.append(panel);root.append(dialog);
 const actionSurface=createActionSurface({dialog,panel,expand,close,family:"finance",allowed:()=>!disposed&&allowed()&&root.isConnected,onClose:()=>{activeIntent=null;content.replaceChildren();title.textContent="";}});
 function openDraft(intent,trigger){
  if(!FINANCE_INTENTS.includes(intent)||!allowed()||disposed)return;
  activeIntent=intent;if(!drafts.has(intent))drafts.set(intent,newFinanceDraft(intent));
  drawDraft();if(actionSurface.open(trigger))title.focus({preventScroll:true});
 }
 function update(action,value){if(!activeIntent||!allowed()||disposed)return;drafts.set(activeIntent,financeDraft(drafts.get(activeIntent),action,value));drawDraft();title.focus({preventScroll:true});}
 function drawDraft(){
  if(!activeIntent)return;
  const state=drafts.get(activeIntent);title.textContent="תצוגת אשף — "+activeIntent;content.replaceChildren();
  content.append(el("p","טיוטה סינתטית בלבד · לא משויכת ללקוח, תיק או ישות מנפיקה אמיתיים.","pf-notice"));
  const stage=el("p",state.stage==="draft"?"1 / 3 · טיוטה":state.stage==="review"?"2 / 3 · סקירה":"3 / 3 · תוצאה מדומה","muted");stage.setAttribute("role","status");content.append(stage);
  if(state.stage==="draft"){
   const label=el("label","סכום דוגמה (₪)"),input=el("input");input.type="text";input.inputMode="decimal";input.maxLength=10;input.autocomplete="off";input.dir="ltr";input.value=state.amount;label.append(input);
   const error=el("p","יש להזין סכום חיובי עם עד שתי ספרות עשרוניות.","pf-draft-error");error.id="pf-draft-error";input.setAttribute("aria-describedby",error.id);
   const review=button("סקירת טיוטה",()=>update("review"),"primary");
   const validate=()=>{const invalid=parseDemoAgorot(input.value)===null;review.disabled=invalid;error.hidden=!invalid||!input.value;input.setAttribute("aria-invalid",String(invalid&&!!input.value));};
   input.addEventListener("input",()=>{if(!allowed()||disposed||!activeIntent)return;drafts.set(activeIntent,financeDraft(drafts.get(activeIntent),"edit",input.value));validate();});
   content.append(label,error,review);validate();
  }else if(state.stage==="review"){
   const amount=el("strong",formatDemoAgorot(parseDemoAgorot(state.amount))+" ₪","pf-draft-amount");amount.dir="ltr";
   content.append(el("p","סכום דוגמה לסקירה"),amount,el("p","אין חישוב מע״מ, מספור, הפקה, חיוב או שליחה.","muted"));
   const label=el("label","תרחיש בדיקה"),select=el("select");for(const [value,text] of [["success","הצלחה מדומה"],["failure","כשל מדומה"],["unknown","מצב לא ידוע"],["cancel","ביטול מדומה"]]){const option=el("option",text);option.value=value;select.append(option);}label.append(select);content.append(label,button("הצגת תוצאה מדומה",()=>update("simulate",select.value),"primary"),button("חזרה לעריכה",()=>update("back")));
  }else{
   const result=el("p",DEMO_OUTCOMES[state.outcome],"pf-draft-result");result.setAttribute("role","status");content.append(result);
  }
  content.append(button("איפוס טיוטה",()=>update("reset")));
 }
 root.dispose=()=>{if(disposed)return;disposed=true;actionSurface.destroy();drafts.clear();activeIntent=null;content.replaceChildren();};
 function render(focus=false){
  cancelMotion(body);body.replaceChildren();if(!allowed())return;
  for(const [id,b] of controls){if(id===current)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");}
  root.dataset.financePage=current;glide(nav,{animate:focus});
  if(current==="overview"){
   const metrics=el("section",undefined,"pf-metrics palma-template-grid");metrics.setAttribute("aria-label","מדדים פיננסיים — מקום שמור");
   for(const [label,sub,role,path] of [["נגבה החודש","תקבולים שהתאמתם אומתה","inflow","M12 4v14m-5-5 5 5 5-5M4 20h16"],["יתרת חובות","לאחר שיוך תקבולים וזיכויים","neutral","M5 4h14v16H5zM8 9h8M8 13h6"],["עבודה שטרם חויבה","רק עבודה שאושרה לחיוב","review","M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2"],["הוצאות החודש","הוצאות שטרם סווגו בנפרד","outflow","M12 20V6m-5 5 5-5 5 5M4 4h16"]]){
    const item=el("div",undefined,"pf-metric palma-template-metric"),head=el("h2",undefined,"palma-semantic palma-semantic-label");head.dataset.role=role;const svg=doc.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("class","palma-semantic-symbol");svg.setAttribute("aria-hidden","true");const shape=doc.createElementNS(svg.namespaceURI,"path");shape.setAttribute("d",path);svg.append(shape);head.append(svg,el("span",label));item.append(head,el("strong","—","pf-value"),el("p",sub,"muted"));metrics.append(item);
   }body.append(metrics);
   const q=card("דורש טיפול","כאן יופיעו פריטים שבאמת מחייבים תשומת לב.");
   pair(q,"חיובים שממתינים לסקירה","שעות, שכר טרחה והוצאות",button("לסקירת הכנסות",()=>go("income")));
   pair(q,"הוצאות לסיווג","מקורות שנקלטו דרך Palma Connect",button("לסקירת הוצאות",()=>go("expenses")));
   pair(q,"תקבולים להתאמה","שיוך תשלום לחשבונית",button("לגבייה",()=>go("income")));
   pair(q,"סגירת תקופה","מסמכים והתאמות לרואה החשבון",button("לסקירת תקופה",()=>go("period")));body.append(q);
  }else if(current==="income"){
   const actions=card("מה תרצה לעשות?","אשף פעולה סינתטי לחשבונית ובקשת תשלום. יתר הפעולות הן המחשה בלבד.");
   const intents=[["בקשת תשלום","דרישת תשלום או שכר טרחה"],["הכנת חשבונית","חיובים שאושרו"],["תיעוד תקבול","רישום תשלום שהתקבל"],["הצעת שכר טרחה","הסכם או הצעה ללקוח"],["תיקון מסמך","זיכוי או תיקון בהתאם לכללים"]];
   for(const [title,desc] of intents){
    const trigger=button("המחשה",()=>{if(FINANCE_INTENTS.includes(title))openDraft(title,trigger);else{composer=title;render(true);}},"quiet");pair(actions,title,desc,trigger);
   }
   if(composer){const p=card("תצוגת אשף — "+composer,"מקום שמור · לא ניתן להזין נתונים או להפיק מסמך.");for(const [t,d] of [["לקוח ותיק","טרם שויך"],["ישות מנפיקה","טרם הוגדרה"],["סכום ומטבע","—"],["מסמך מקור ואישור","טרם זמינים"]])pair(p,t,d);p.append(button("סגירת המחשה",()=>{composer=null;render(true);}));body.append(p);}
   body.append(actions);const q=card("חיובים וגבייה","מקום שמור לרשומות המקושרות לתיקים ולהסכמי שכר טרחה.");for(const [t,d] of [["חיובים לאישור","מגיעים מ־Palma Time והוצאות"],["מסמכים","תצוגת חשבוניות, קבלות וזיכויים"],["חובות והתאמות","תקבולים חלקיים, שיוכים ומחלוקות"]])pair(q,t,d,future());body.append(q);
  }else if(current==="expenses"){
   const p=card("קליטת הוצאה","מקום שמור לשיתוף מסמך דרך Palma Connect. הסריקה והקליטה אינן פעילות כאן.");
   pair(p,"מסמך מקור","צילום, PDF או דואר אלקטרוני",future());
   for(const [t,d] of [["ספק ותאריך","שדות שיחולצו ממסמך המקור"],["סכום, מטבע ומע״מ","ערכים ייבדקו לפני אישור"],["סיווג ושיוך","הוצאת משרד או הוצאה עבור לקוח"],["אישור","סקירה לפני רישום או החזר"]])pair(p,t,d);body.append(p,card("הוצאות לסקירה","אין רשומות בדוגמה זו. כאן תופיע רשימת המסמכים שנקלטו."));
  }else{
   const p=card("סקירת תקופה","מקום שמור לתהליכי התאמה, דיווח והעברת חומרים לרואה החשבון.");
   for(const [t,d] of [["דוחות רווחיות","מבוססים על חיובים, עבודה והוצאות שאושרו"],["התאמות ותזרים","מידע מאומת ממקורות מורשים"],["העברה לרואה החשבון","מסמכי מקור, דוחות וייצוא מורשה"],["סגירת תקופה","בקרת פריטים פתוחים ואישור"]])pair(p,t,d,future());
   body.append(p,card("נאמנויות ופיקדונות","יכולת נפרדת שתוצג רק לאחר הגדרה ובדיקת הרשאות. אינה פעילה בדוגמה."));
  }
  if(focus){motionEnter(body,"context");const target=composer&&current==="income"?body.querySelector("h2"):nav.querySelector('[aria-current="page"]');if(target){if(target.tagName==="H2")target.tabIndex=-1;target.focus({preventScroll:true});}}
 }
 host.append(root);render();return root;
}
