import {pageHeading} from "./packages/design-system/surface-system.mjs";
import {semanticLabel} from "./packages/design-system/semantic.mjs";
import {translate} from "./packages/language/runtime.mjs";
import {examplesFor} from "./sheilta-core.mjs";
export function mountSheilta(root,{store,scope,matter=null,data,allowed,exit,chat,lang="he"}){
 const examples=examplesFor(data,matter),wrap=document.createElement("section");wrap.className="sheilta";
 const t=(k,p)=>translate(lang,"sheilta."+k,p).text;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const btn=(text,fn,cls)=>{const b=el("button",text,cls);b.type="button";b.addEventListener("click",()=>{if(valid())fn();});return b;};
 const valid=()=>allowed()&&wrap.isConnected;
 let selected=null,active=null;
 const content=el("div",undefined,"sheilta-body");
 pageHeading(wrap,t("title"),t("notice"));if(exit)wrap.append(btn(t("return"),exit,"quiet"));const chatHost=el("div",undefined,"sheilta-chat-host");wrap.append(chatHost,content);root.append(wrap);const disposeChat=chat?chat(chatHost):null;
 function render(){
  if(!valid())return;content.replaceChildren();
  const list=store.list(scope,matter);
  if(!active){
   content.append(el("h2",t("subtitle")));
   const prompt=el("textarea");prompt.maxLength=400;prompt.rows=3;prompt.setAttribute("aria-label",t("prompt"));prompt.placeholder=t("prompt");
   const start=btn(t("start"),()=>{if(!selected)return;const s=store.start(scope,matter,selected);if(!s){status.textContent=t("limit");return;}active=s;render();},"primary");start.disabled=true;
   const status=el("p");status.setAttribute("role","status");
   content.append(prompt,el("p",t("fixed"),"muted"),start,status,el("h3",t("examples")));
   for(const x of examples)content.append(btn(t(x.kind,{title:x.title}),()=>{selected=x;prompt.value=t(x.kind,{title:x.title});start.disabled=false;prompt.focus();},"quiet"));
   if(!examples.length)content.append(el("p",t("empty"),"muted"));
   if(list.length){content.append(el("h3",t("history")));for(const s of list)content.append(btn(s.title+" · "+t("revision",{number:s.revision}),()=>{active=s;render();},"quiet"));}
   return;
  }
  const s=active,area=el("div",undefined,"sheilta-work"),editor=el("section",undefined,"panel"),source=el("section",undefined,"panel");
  content.append(btn(t("new"),()=>{active=null;selected=null;render();},"quiet"),el("h2",s.title),el("p",t("revision",{number:s.revision}),"muted"),area);
  editor.append(el("h3",t("artifact")));const field=el("textarea");field.value=s.text;field.rows=5;field.maxLength=4000;field.setAttribute("aria-label",t("artifact"));field.dir="auto";
  const status=el("p");status.setAttribute("role","status");
  const save=btn(t("save"),()=>{const updated=store.save(scope,matter,s.id,s.revision,field.value);if(updated){active=updated;render();}},"quiet");editor.append(field,save,status);
  source.append(semanticLabel(document,"document",t("source"),{tag:"h3"}),el("p",s.source.label+" · "+s.source.clause,"muted"),el("p",s.source.text));
  if(s.proposal){
   source.append(semanticLabel(document,"assistant",t("changes"),{tag:"h3"}),el("p",s.proposal.label+" · "+s.proposal.clause,"muted"),el("p",s.proposal.text));
   if(s.proposal.status==="pending"){
    const accept=btn(t("accept"),()=>{if(field.value!==s.text){status.textContent=t("dirty");return;}const updated=store.decide(scope,matter,s.id,s.revision,"accepted");if(updated){active=updated;render();}},"primary");
    accept.disabled=s.proposal.base!==s.revision;
    if(accept.disabled)source.append(el("p",t("stale"),"muted"));
    source.append(accept,btn(t("reject"),()=>{if(field.value!==s.text){status.textContent=t("dirty");return;}const updated=store.decide(scope,matter,s.id,s.revision,"rejected");if(updated){active=updated;render();}},"quiet"));
   }else source.append(semanticLabel(document,s.proposal.status==="accepted"?"success":"neutral",t(s.proposal.status),{tag:"p"}));
  }
  area.append(editor,source);content.append(el("h3",t("history")));
  for(const e of s.events)content.append(el("p",t(e.kind)+" · "+t("revision",{number:e.revision}),"muted"));
  content.append(el("p",t("noapproval"),"muted"));
 }
 render();return ()=>{disposeChat?.();wrap.replaceChildren();};
}
