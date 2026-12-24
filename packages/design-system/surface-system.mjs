import {semanticIcon} from "./symbols.mjs";
import {applyAttentionProfile} from "./surface-behavior.mjs";
// Shared screen geometry contract. Width tokens live in tokens.css, not in routes.
export const SURFACE_ROUTES=Object.freeze({
 today:"standard",inbox:"standard",matters:"standard",matter:"work",docs:"standard",
 comparison:"review",tasks:"standard",people:"standard",time:"work",finance:"standard",
 tools:"standard",worktime:"work",sheilta:"work",history:"standard",help:"standard",
 create:"standard",settings:"standard"
});
export function surfaceProfile(route,{protected:concealed=false,context=false}={}){
 if(concealed)return "protected";
 if(route==="matter"&&context)return "review";
 return Object.hasOwn(SURFACE_ROUTES,route)?SURFACE_ROUTES[route]:"standard";
}
export function routeAttentionMode(route,{protected:concealed=false}={}){
 if(concealed)return "browse";
 return ["matter","comparison","time","worktime","sheilta"].includes(route)?"inspect":"browse";
}
export function applySurface(main,route,{protected:concealed=false,context=false}={}){
 const profile=surfaceProfile(route,{protected:concealed,context});
 main.dataset.page=route;main.dataset.surface=profile;applyAttentionProfile(main,routeAttentionMode(route,{protected:concealed}));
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
