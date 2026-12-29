import {pageHeading} from "./packages/design-system/surface-system.mjs";
import {semanticLabel} from "./packages/design-system/semantic.mjs";
import {translate} from "./packages/language/runtime.mjs";
import {examplesFor} from "./sheilta-core.mjs";
import {motionEnter,cancelEnter} from "./packages/design-system/flow.mjs";
export function mountSheilta(root,{store,scope,matter=null,data,allowed,exit,chat,lang="he"}){
 const examples=examplesFor(data,matter),wrap=document.createElement("section");wrap.className="sheilta";
 const t=(k,p)=>translate(lang,"sheilta."+k,p).text;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const btn=(text,fn,cls)=>{const b=el("button",text,cls);b.type="button";b.addEventListener("click",()=>{if(valid())fn();});return b;};
 const valid=()=>allowed()&&wrap.isConnected;
 let selected=null,active=null;
 const content=el("div",undefined,"sheilta-body");
 pageHeading(wrap,t("title"),t("notice"),{route:"sheilta"});if(exit)wrap.append(btn(t("return"),exit,"quiet"));const chatHost=el("div",undefined,"sheilta-chat-host");wrap.append(chatHost,content);root.append(wrap);const disposeChat=chat?chat(chatHost):null;
 function render({transition=false}={}){
  if(!valid())return;cancelEnter(content);content.replaceChildren();
  const list=store.list(scope,matter);
  if(!active){
   const heading=el("h2",t("subtitle"));heading.tabIndex=-1;content.append(heading);
   const start=btn(t("start"),()=>{if(!selected)return;const s=store.start(scope,matter,selected);if(!s){status.textContent=t("limit");return;}active=s;render({transition:true});content.querySelector("h2")?.focus({preventScroll:true});},"primary sheilta-example-start");start.disabled=!selected;
   const status=el("p");status.setAttribute("role","status");
   const options=el("div",undefined,"sheilta-example-options");options.setAttribute("role","group");options.setAttribute("aria-label",t("examples"));
   content.append(el("p",t("fixed"),"muted"),el("h3",t("examples")),options);
   for(const x of examples){const choice=btn(t(x.kind,{title:x.title}),()=>{selected=x;for(const b of options.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b===choice));start.disabled=false;},"quiet");choice.setAttribute("aria-pressed",String(selected===x));options.append(choice);}
   content.append(start,status);
   if(!examples.length)content.append(el("p",t("empty"),"muted"));
   if(list.length){content.append(el("h3",t("history")));for(const s of list)content.append(btn(s.title+" · "+t("revision",{number:s.revision}),()=>{active=s;render({transition:true});content.querySelector("h2")?.focus({preventScroll:true});},"quiet"));}
   if(transition)motionEnter(content,"context");return;
  }
  const s=active,area=el("div",undefined,"sheilta-work"),editor=el("section",undefined,"panel"),source=el("section",undefined,"panel");
  const artifactTitle=el("h2",s.title);artifactTitle.tabIndex=-1;content.append(btn(t("new"),()=>{active=null;selected=null;render({transition:true});content.querySelector("h2")?.focus({preventScroll:true});},"quiet"),artifactTitle,el("p",t("revision",{number:s.revision}),"muted"),area);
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
  content.append(el("p",t("noapproval"),"muted"));if(transition)motionEnter(content,"context");
 }
 render();return ()=>{cancelEnter(content);disposeChat?.();wrap.replaceChildren();};
}
