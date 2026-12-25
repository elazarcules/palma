import {semanticIcon} from "./symbols.mjs";
import {applyAttentionProfile} from "./surface-behavior.mjs";
// Shared screen geometry contract. Width tokens live in tokens.css, not in routes.
import {routeContract,SURFACE_ROUTES} from "./coverage.mjs";
export {SURFACE_ROUTES};
export function surfaceProfile(route,{protected:concealed=false,context=false}={}){
 if(concealed)return "protected";
 if(route==="matter"&&context)return "review";
 return Object.hasOwn(SURFACE_ROUTES,route)?SURFACE_ROUTES[route]:"standard";
}
export function routeAttentionMode(route,{protected:concealed=false}={}){
 if(concealed)return "browse";
 return routeContract(route)?.attention??"browse";
}
export function applySurface(main,route,{protected:concealed=false,context=false}={}){
 const profile=surfaceProfile(route,{protected:concealed,context});
 const contract=routeContract(route);main.dataset.page=route;main.dataset.surface=profile;main.dataset.routeKind=concealed?"protected":(contract?.kind??"reading");main.dataset.routeFamily=concealed?"reading":(contract?.family??"reading");applyAttentionProfile(main,routeAttentionMode(route,{protected:concealed}));
 const shell=main.closest(".workspace-layout");if(shell)shell.dataset.surface=profile;
 return profile;
}
export function pageHeading(root,title,subtitle,{route=null}={}){
 const doc=root.ownerDocument,head=doc.createElement("div"),h=doc.createElement("h1");
 head.className="palma-page-heading";head.dataset.headerKind=route==="today"?"rhythm":["matter","comparison","sheilta","worktime"].includes(route)?"context":"compact";
 const label=doc.createElement("span");label.className="palma-heading-label";label.textContent=title;
 if(route){const svg=semanticIcon(doc,route);svg.classList.add("palma-heading-symbol");h.append(svg);}h.append(label);head.append(h);
 if(subtitle){const p=doc.createElement("p");p.className="muted";p.textContent=subtitle;head.append(p);}
 root.append(head);return head;
}

// One section grammar for work lists and reading surfaces; no arbitrary per-route card nesting.
let sectionSerial=0;
export function pageSection(root,title,{action=null,summary=null,kind="surface"}={}){
 const doc=root.ownerDocument,header=doc.createElement("div"),label=doc.createElement("div"),h=doc.createElement("h2"),panel=doc.createElement("section");
 header.className="section-title palma-template-header";label.className="palma-section-label";
 h.id="palma-section-"+(++sectionSerial);h.textContent=title;label.append(h);
 if(summary){const p=doc.createElement("p");p.className="muted";p.textContent=summary;label.append(p);}
 header.append(label);if(action)header.append(action);
 panel.className="panel";panel.dataset.sectionKind=kind;panel.setAttribute("aria-labelledby",h.id);
 if(kind==="list")panel.classList.add("palma-work-list");
 root.append(header,panel);return panel;
}
export function emptyWorkList(panel,message){
 const p=panel.ownerDocument.createElement("p");p.className="palma-work-empty muted";p.textContent=message;panel.append(p);return p;
}
