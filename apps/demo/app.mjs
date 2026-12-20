import {createContext} from "./packages/omnisurface/context.mjs";
import {discover,propose} from "./packages/omnisurface/engine.mjs";
const $=id=>document.getElementById(id);
const w={personal:"10000000-0000-0000-0000-000000000001",firm:"10000000-0000-0000-0000-000000000002"};
const ctx=createContext({actor:"10000000-0000-0000-0000-000000000003",session:"10000000-0000-0000-0000-000000000004",workspace:w.personal});
const docs={
 personal:[["20000000-0000-0000-0000-000000000001","הסכם מכר — גרסה 3"],["20000000-0000-0000-0000-000000000002","הסכם מכר — גרסה 4"],["20000000-0000-0000-0000-000000000003","נספח סינתטי"]],
 firm:[["30000000-0000-0000-0000-000000000001","הסכם שירות — גרסה 1"],["30000000-0000-0000-0000-000000000002","הסכם שירות — גרסה 2"]]
};
const routes=[["office.today","היום"],["matter.list","תיקים"],["document.list","מסמכים"],["task.list","משימות"],["tools.open","כלים"]];
let page="office.today",dark=false;
function el(tag,text,cls){let e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function button(text,fn,cls){let b=el("button",text,cls);b.type="button";b.addEventListener("click",fn);return b;}
function visibleDocs(){return docs[$("workspace").value]??[];}
function go(id){page=id;ctx.invalidate();render();$("main").focus();}
function renderContent(){
 const s=ctx.snapshot(),root=$("content");root.replaceChildren();
 if(s.locked||s.mode!=="normal"){root.append(el("h1",s.locked?"סביבת העבודה נעולה":"מצב פרטיות"),el("p","תוכן, מסמכים וחיפוש מוסתרים. הדמו אינו מספק אימות זהות אמיתי.","muted"));return;}
 const title=routes.find(x=>x[0]===page)?.[1]??"סביבת עבודה";
 root.append(el("h1",page==="office.today"?"היום שלך":title),el("p",page==="office.today"?"סביבת עבודה אישית, כל הפעולות במקום אחד.":"מסך המחשה עם נתונים סינתטיים.","muted"));
 const panel=el("section",undefined,"panel");
 panel.append(el("h2","מסמכים לדוגמה"),el("p","בחר שני מסמכים כדי לגלות פעולה הקשרית. אין העלאה או עיבוד של קבצים אמיתיים.","muted"));
 for(const [id,name] of visibleDocs()){
  const row=el("div",undefined,"doc"),label=el("label"),input=el("input");input.type="checkbox";input.checked=s.selection.some(x=>x.id===id);
  input.addEventListener("change",()=>{let v=ctx.snapshot();let sel=v.selection.filter(x=>x.id!==id);if(input.checked)sel.push({id,kind:"version",workspace:v.workspace});if(!ctx.setSelection(sel)){input.checked=false;$("status").textContent="ניתן לבחור עד שני מסמכים.";return;}renderSuggestions();$("review").replaceChildren();});
  label.append(input,el("span",name));row.append(label);panel.append(row);
 }
 root.append(panel);
}
function renderSuggestions(){
 const s=ctx.snapshot(),root=$("suggestions");root.replaceChildren();
 if(s.locked||s.mode!=="normal")return;
 const results=discover(s.query,s);for(const c of results){let b=button(c.label,()=>choose(c.id));b.append(el("small",c.selectionReady?"מתאים לבחירה":"פעולה"));root.append(b);}
 $("status").textContent=results.length+" פעולות זמינות";
 if(!results.length)root.append(el("p","לא נמצאה פעולה. נסה ״השווה״ או ״סרוק״.","muted"));
}
function choose(id){
 const s=ctx.snapshot(),r=propose(id,s),root=$("review");root.replaceChildren();
 if(r.type==="blocked"){root.append(el("p","הפעולה חסומה במצב הנוכחי."));return;}
 if(r.type==="select"){root.append(el("h2","נדרשת בחירת פריטים"),el("p","בחר את המסמכים המתאימים מתוך הרשימה."));return;}
 if(r.type==="review"){ctx.setReview(r);root.append(el("h2",id==="document.compare"?"בקשת השוואה":"סקירת משימה"));for(const item of s.selection){root.append(el("p",visibleDocs().find(d=>d[0]===item.id)?.[1]??"פריט דמה"));}root.append(button("אישור בהדגמה",()=>{const v=ctx.snapshot();if(!v.review||v.locked||v.mode!=="normal")return;root.replaceChildren(el("h2","הבקשה אושרה בהדגמה"),el("p","לא נשלחה בקשה לשרת ולא הופעלה השוואה אמיתית.","muted"));ctx.setQuery(v.query);},"primary"));return;}
 if(r.type==="step-up-route"){root.append(el("h2","שיתוף מבוקר"),el("p","שיתוף אמיתי דורש אימות מוגבר בצד השרת. אינו זמין בדמו."));return;}
 root.append(el("h2","ניווט ליכולת"),el("p",r.renderer+" — ממשק היעד טרם חובר לשרת.","muted"));
}
function render(){
 const s=ctx.snapshot(),nav=$("nav");nav.replaceChildren();
 for(const [id,label] of routes){const b=button(label,()=>go(id));if(id===page)b.setAttribute("aria-current","page");nav.append(b);}
 $("privacy").setAttribute("aria-pressed",String(s.mode!=="normal"));$("lock").textContent=s.locked?"פתיחה בהדגמה":"נעילה";
 $("query").value=s.query;$("omni").hidden=s.locked||s.mode!=="normal";$("review").replaceChildren();renderContent();renderSuggestions();
}
$("workspace").addEventListener("change",()=>{ctx.switchWorkspace(w[$("workspace").value]);page="office.today";render();});
$("privacy").addEventListener("click",()=>{ctx.setMode(ctx.snapshot().mode==="normal"?"public":"normal");render();});
$("lock").addEventListener("click",()=>{if(ctx.snapshot().locked)ctx.unlockDemo();else ctx.lock();render();});
$("theme").addEventListener("click",()=>{dark=!dark;document.documentElement.dataset.theme=dark?"dark":"light";$("theme").setAttribute("aria-pressed",String(dark));});
$("query").addEventListener("input",e=>{ctx.setQuery(e.target.value);$("review").replaceChildren();renderSuggestions();});
document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"&&!$("omni").hidden){e.preventDefault();$("query").focus();}});
render();
