import {translate,languages} from "./packages/language/runtime.mjs";
import {UNIT,TYPES,FIXTURE,createField,moveField,issues} from "./sign-layout.mjs";
const $=id=>document.getElementById(id);
const ns="http://www.w3.org/2000/svg";
let lang="he",page=1,selected=null,drag=null,layout={recipients:structuredClone(FIXTURE),fields:[]};
const t=(key,params)=>translate(lang,"sign."+key,params).text;
const svg=(name,attrs)=>{const el=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;};
function option(value,label){const o=document.createElement("option");o.value=value;o.textContent=label;return o;}
const signerLabel=id=>t(id===FIXTURE[0].id?"first":"second");
const fieldLabel=f=>t(f.type)+" · "+signerLabel(f.recipientId);
const chosen=()=>layout.fields.find(f=>f.id===selected);
const marks=$("marks"),sheet=$("sheet");
function rect(f){return {x:f.x*600/UNIT,y:f.y*848/UNIT,width:f.width*600/UNIT,height:f.height*848/UNIT};}
function draw(){
 marks.replaceChildren();
 for(const [index,f] of layout.fields.entries()){
  if(f.page!==page)continue;
  const box=rect(f),g=svg("g",{"class":"sign-mark","data-field":f.id,"data-selected":f.id===selected,"aria-hidden":"true"});
  g.append(svg("rect",{...box,rx:5}));
  const label=svg("text",{x:box.x+box.width/2,y:box.y+box.height/2,"text-anchor":"middle","dominant-baseline":"central"});label.textContent=String(index+1);g.append(label);marks.append(g);
 }
}
function updateSelection(){
 const f=chosen();$("selection").hidden=!f;
 for(const b of $("field-list").querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.id===selected));
 for(const g of marks.children)g.dataset.selected=String(g.dataset.field===selected);
 if(f){$("position").value="X "+(f.x/10000).toFixed(1)+"% / Y "+(f.y/10000).toFixed(1)+"%";$("required").checked=f.required;}
}
function renderFields(){
 const list=$("field-list");list.replaceChildren();
 for(const [index,f] of layout.fields.entries()){
  if(f.page!==page)continue;
  const b=document.createElement("button");b.type="button";b.dataset.id=f.id;b.textContent=(index+1)+". "+fieldLabel(f);b.addEventListener("click",()=>{selected=f.id;updateSelection()});list.append(b);
 }
 if(!list.children.length){const p=document.createElement("p");p.className="muted";p.textContent=t("none");list.append(p);}
 $("add").disabled=layout.fields.length>=30;draw();updateSelection();
}
function change(){ $("status").textContent=t("changed"); }
function stopDrag(cancel=false){
 if(!drag)return;
 const d=drag;drag=null;
 if(cancel){const i=layout.fields.findIndex(f=>f.id===d.original.id);if(i>=0)layout.fields[i]=d.original;draw();updateSelection();}
 if(sheet.hasPointerCapture(d.pointer))sheet.releasePointerCapture(d.pointer);
}
function renderPage(){stopDrag(true);$("page-number").textContent=page+" / 2";$("paper-number").textContent=page+" / 2";$("prev").disabled=page===1;$("next").disabled=page===2;renderFields();}
function renderLanguage(){
 stopDrag(true);document.documentElement.lang=lang;document.documentElement.dir=languages[lang].dir;document.title=t("title")+" | Palma Sign";
 for(const el of document.querySelectorAll("[data-t]"))el.textContent=t(el.dataset.t);
 $("paper-title").textContent=t("paper");$("paper-note").textContent=t("sample");$("sheet-title").textContent=t("document");$("position").setAttribute("aria-label",t("position"));
 const r=$("recipient").value||FIXTURE[0].id,ty=$("type").value||"signature";
 $("recipient").replaceChildren(...FIXTURE.map(f=>option(f.id,signerLabel(f.id))));$("recipient").value=r;
 $("type").replaceChildren(...TYPES.map(f=>option(f,t(f))));$("type").value=ty;
 $("signers").replaceChildren(...layout.recipients.map(r=>{
  const l=document.createElement("label"),span=document.createElement("span"),s=document.createElement("select");
  span.textContent=signerLabel(r.id)+" · "+t("stage");s.append(option("1","1"),option("2","2"));s.value=String(r.stage);s.addEventListener("change",()=>{r.stage=Number(s.value);change()});l.append(span,s);return l;
 }));
 renderPage();$("status").textContent="";
}
function setPosition(f,x,y){const next=moveField(f,x,y);layout.fields[layout.fields.findIndex(z=>z.id===f.id)]=next;const g=[...marks.children].find(z=>z.dataset.field===f.id);if(g){const b=rect(next);for(const [k,v] of Object.entries(b))g.firstElementChild.setAttribute(k,v);g.lastElementChild.setAttribute("x",b.x+b.width/2);g.lastElementChild.setAttribute("y",b.y+b.height/2);}updateSelection();}
function point(e){const ctm=sheet.getScreenCTM();if(!ctm)return null;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(ctm.inverse());return {x:p.x*UNIT/600,y:p.y*UNIT/848};}
sheet.addEventListener("pointerdown",e=>{const g=e.target.closest(".sign-mark");if(!g||drag||!e.isPrimary||e.button!==0)return;const f=layout.fields.find(z=>z.id===g.dataset.field),p=point(e);if(!f||!p)return;selected=f.id;updateSelection();drag={pointer:e.pointerId,original:{...f},start:p};sheet.setPointerCapture(e.pointerId);});
sheet.addEventListener("pointermove",e=>{if(!drag||e.pointerId!==drag.pointer)return;const p=point(e),f=chosen();if(p&&f)setPosition(f,drag.original.x+p.x-drag.start.x,drag.original.y+p.y-drag.start.y);});
sheet.addEventListener("pointerup",e=>{if(drag&&e.pointerId===drag.pointer){stopDrag();change();}});
for(const event of ["pointercancel","lostpointercapture"])sheet.addEventListener(event,e=>{if(drag&&e.pointerId===drag.pointer)stopDrag(true);});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&drag){stopDrag(true);e.preventDefault();}});
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopDrag(true);});
$("lang").addEventListener("change",e=>{lang=e.target.value;renderLanguage();});
$("theme").value=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
document.documentElement.dataset.theme=$("theme").value;
$("theme").addEventListener("change",e=>{document.documentElement.dataset.theme=e.target.value;});
$("prev").addEventListener("click",()=>{page=1;selected=null;renderPage()});
$("next").addEventListener("click",()=>{page=2;selected=null;renderPage()});
$("add").addEventListener("click",()=>{if(layout.fields.length>=30)return;const f=createField({id:crypto.randomUUID(),recipientId:$("recipient").value,type:$("type").value,page});layout.fields.push(f);selected=f.id;renderFields();change();});
for(const b of document.querySelectorAll("[data-dx]"))b.addEventListener("click",()=>{const f=chosen();if(f){setPosition(f,f.x+Number(b.dataset.dx),f.y+Number(b.dataset.dy));change();}});
$("required").addEventListener("change",()=>{const f=chosen();if(f){f.required=$("required").checked;change();}});
$("remove").addEventListener("click",()=>{if(!chosen())return;layout.fields=layout.fields.filter(f=>f.id!==selected);selected=null;renderFields();$("add").focus();change();});
$("review").addEventListener("click",()=>{const result=issues(layout);$("status").textContent=result.length?result.map(x=>t(x)).join(" "):t("ready");});
$("reset").addEventListener("click",()=>{stopDrag(true);layout={recipients:structuredClone(FIXTURE),fields:[]};page=1;selected=null;renderLanguage();change();});
renderLanguage();
