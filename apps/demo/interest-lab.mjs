import {shekelInterest} from "./packages/calculators/interest.mjs";
import * as M from "./interest-lab-model.mjs";
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
const shekels=n=>M.money(n)+" ₪";
let form=M.emptyForm(today()),next=1,result=null,timer=0;
const touched=new Set(),yes=v=>v===null?null:v?"yes":"no";
function radio(name,value,label,on){const l=el("label",undefined,"interest-choice"),i=el("input");i.type="radio";i.name=name;i.value=value;i.checked=on;l.append(i,document.createTextNode(label));return l;}
function field(id,label,type,value){
 const box=el("div",undefined,"interest-field"),l=el("label",label),i=el("input"),e=el("p",undefined,"interest-error");
 l.htmlFor=i.id=i.name=id;i.value=value;if(type==="date")i.type="date";else{i.inputMode="decimal";i.autocomplete="off";i.dir="ltr";}
 e.id=id+"-error";e.hidden=true;i.setAttribute("aria-describedby",e.id);box.append(l,i,e);return box;
}
function drawPayments(){
 $("payments").replaceChildren(...form.payments.map((p,n)=>{
  const row=el("div",undefined,"interest-payment"),b=el("button","הסרה","quiet");row.role="group";row.setAttribute("aria-label","תשלום "+(n+1));
  b.type="button";b.setAttribute("aria-label","הסרת תשלום "+(n+1));
  b.addEventListener("click",()=>{form.payments=form.payments.filter(x=>x.id!==p.id);if(!form.payments.length){form.allocation=null;form.base=null;}drawPayments();drawChoices();update();$("add").focus();});
  row.append(field("date-"+p.id,"תאריך","date",p.date),field("amount-"+p.id,"סכום (₪)","text",p.amount),b);return row;
 }));
 $("add").disabled=form.payments.length>=30;
}
function drawChoices(){
 const open=form.payments.length>0&&form.lateFees!==null;
 $("allocation").hidden=!open;$("base").hidden=!open||!form.lateFees;
 if(open&&!M.allocationsFor(form.lateFees).some(a=>a.id===form.allocation))form.allocation=null;
 $("allocation-options").replaceChildren(...(open?M.allocationsFor(form.lateFees).map(a=>radio("allocation",a.id,a.label,a.id===form.allocation)):[]));
 $("base-options").replaceChildren(...(open&&form.lateFees?M.BASES.map(b=>radio("base",b.id,b.label,b.id===form.base)):[]));
}
function fill(){
 for(const k of ["principal","interestFrom","dueDate","until","oldAmount"])$(k).value=form[k];
 for(const k of ["joins","lateFees"])for(const i of document.querySelectorAll('input[name="'+k+'"]'))i.checked=i.value===yes(form[k]);
 touched.clear();drawPayments();drawChoices();update();
}
function showErrors(list){
 for(const p of document.querySelectorAll(".interest-error")){
  const id=p.id.slice(0,-6),e=touched.has(id)?list.find(x=>x.field===id):null;
  p.hidden=!e;p.textContent=e?.text??"";$(id).setAttribute("aria-invalid",String(!!e));
 }
}
// The old total leaves the screen as soon as an input is not complete.
function wait(text,items){
 result=null;$("waiting").hidden=false;$("answer").hidden=$("choices").hidden=$("detail").hidden=true;$("waiting-text").textContent=text;
 $("missing").replaceChildren(...items.map(m=>{const li=el("li"),b=el("button",m.label);b.type="button";b.addEventListener("click",()=>{const t=$(m.field);t.scrollIntoView({block:"center"});(t.tagName==="FIELDSET"?t.querySelector("input"):t).focus();});li.append(b);return li;}));
 $("bar-label").textContent=text;$("bar-total").textContent="";say(text);
}
function say(text){clearTimeout(timer);timer=setTimeout(()=>{if($("live").textContent!==text)$("live").textContent=text;},700);}
function update(){
 const old=M.isOld(form),open=M.joinIsOpen(form);
 $("old").hidden=!old;$("joins").hidden=!open;$("joins-law").hidden=!old||open||!form.dueDate;$("copied").textContent="";
 const bad=M.errors(form);showErrors(bad);
 if(bad.length)return wait(bad.length===1?"צריך לתקן פרט אחד":"צריך לתקן "+bad.length+" פרטים",bad.map(b=>({field:b.field,label:b.text})));
 const need=M.missing(form);
 if(need.length)return wait(need.length===1?"חסר פרט אחד לחישוב":"חסרים "+need.length+" פרטים לחישוב",need);
 const r=shekelInterest(M.toInput(form));
 if(!r.ok)return wait("אי אפשר לחשב עם הפרטים האלה",[]);
 show(r);
}
function show(r){
 result=r;const b=r.balance;$("waiting").hidden=true;$("answer").hidden=$("detail").hidden=false;
 $("total").textContent=$("bar-total").textContent=shekels(b.total);$("bar-label").textContent=r.final?"סך החוב":"סך החוב (זמני)";
 $("provisional").hidden=r.final;$("provisional").textContent=r.final?"":"תוצאה זמנית. השיעור מ־"+M.showDate(r.provisional[0].from)+" עוד לא פורסם, והחישוב משתמש בשיעור של הרבעון הקודם.";
 $("overpaid").hidden=!r.overpaid;$("overpaid").textContent=r.overpaid?"התשלומים גבוהים מהחוב ב־"+shekels(r.overpaid)+".":"";
 const rows=[["קרן",b.principal],["ריבית שטרם צורפה לקרן",b.interest]];if(b.oldLawInterest)rows.push(["ריבית והצמדה עד סוף 2024",b.oldLawInterest]);if(form.lateFees)rows.push(["דמי פיגורים",b.lateFees]);
 $("balance").replaceChildren(...rows.map(([k,v])=>{const d=el("div"),dd=el("dd");dd.append(el("bdi",shekels(v)));d.append(el("dt",k),dd);return d;}));
 const rate=M.SAMPLE_RATES.shekel.find(q=>form.until>=q.from&&form.until<=q.to);
 $("daily").textContent=rate&&b.principal?"כל יום נוסף מוסיף כ־"+shekels(M.stretch({base:b.principal,days:1,rate:rate.value}))+" ריבית.":"";
 const alt=M.alternatives(form,shekelInterest);$("choices").hidden=!alt.length;
 $("choice-list").replaceChildren(...alt.map(a=>{const d=el("div");d.append(el("h3",a.title),...a.options.map(o=>{const p=el("div",undefined,"interest-option");p.dataset.on=String(o.on);p.append(el("span",o.label+(o.on?" (נבחר)":"")),el("bdi",o.total===null?"לא זמין":shekels(o.total)));return p;}));return d;}));
 $("steps").replaceChildren(...M.steps(r).map(s=>{const li=el("li");li.dataset.kind=s.kind;li.append(el("strong",M.showDate(s.date)+" · "+s.title),el("bdi",shekels(s.amount)),el("span",s.detail,"muted"));return li;}));
 say("סך החוב "+shekels(b.total)+(r.final?"":", תוצאה זמנית"));
}
function read(e){
 const {name,value}=e.target,pay=/^(date|amount)-(.+)$/.exec(name);
 if(pay){const p=form.payments.find(x=>x.id===pay[2]);if(p)p[pay[1]]=value;}
 else if(name==="lateFees"||name==="joins"){form[name]=value==="yes";if(name==="lateFees")drawChoices();}
 else if(name in form)form[name]=value;
 update();
}
$("form").addEventListener("input",read);
$("form").addEventListener("submit",e=>e.preventDefault());
$("form").addEventListener("focusout",e=>{
 const {name}=e.target;if(!name||e.target.type==="radio")return;touched.add(name);
 if(e.target.inputMode==="decimal"){const n=M.parseMoney(e.target.value);if(n!==null){e.target.value=M.money(n).replace(/\.00$/,"");read(e);return;}}
 showErrors(M.errors(form));
});
$("add").addEventListener("click",()=>{const id="p"+next++;form.payments.push({id,date:"",amount:""});drawPayments();drawChoices();update();$("date-"+id).focus();});
const load=name=>{const x=structuredClone(M.EXAMPLES[name]);form={...M.emptyForm(today()),...x};next=form.payments.length+1;fill();};
for(const b of document.querySelectorAll("[data-example]"))b.addEventListener("click",()=>load(b.dataset.example));
$("clear").addEventListener("click",()=>{form=M.emptyForm(today());next=1;fill();$("principal").focus();});
$("copy").addEventListener("click",async()=>{if(!result)return;const text=M.summary(form,result);try{await navigator.clipboard.writeText(text);$("copied").textContent="הסיכום הועתק.";}catch{$("copied").textContent="הדפדפן לא אישר העתקה.";}});
$("theme").value=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
const theme=()=>{document.documentElement.dataset.theme=$("theme").value;};theme();$("theme").addEventListener("change",theme);
const asked=new URLSearchParams(location.search).get("example");
if(asked&&Object.hasOwn(M.EXAMPLES,asked))load(asked);else fill();
