// Canonical semantic SVG registry; preserve existing Palma navigation outlines.
const paths={finance:"M3 6h16a2 2 0 0 1 2 2v11H3z M3 6V4h14 M16 11h5v5h-5a2.5 2.5 0 0 1 0-5z",settings:"M4 6h16M4 12h16M4 18h16 M9 4v4M15 10v4M9 16v4",lock:"M6 11h12v10H6z M8 11V7a4 4 0 0 1 8 0v4",privacy:"M3 3l18 18 M10 6a11 11 0 0 1 11 6 11 11 0 0 1-3 3 M6 6a11 11 0 0 0-3 6 11 11 0 0 0 12 5",firm:"M5 21V5h14v16 M9 9h1m4 0h1m-6 4h1m4 0h1 M10 21v-4h4v4",today:"M3 11 12 3l9 8v10H3z M9 21v-7h6v7",inbox:"M4 5h16l2 10v5H2v-5z M2 15h6l2 3h4l2-3h6",matters:"M3 6h7l2 2h9v12H3z",docs:"M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6m-6 4h6",tasks:"M4 5h16v15H4z M8 12l3 3 5-6",people:"M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21v-2a8 8 0 0 1 16 0v2",tools:"M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",time:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l4 2"};
const extras={search:"M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M15 15l6 6",matter:paths.matters,comparison:"M3 5h8v14H3z M13 5h8v14h-8z M6 9h2m8 0h2 M6 13h2m8 0h2",worktime:"M12 8v5l3 2 M9 2h6 M12 2v3 M19 6l2 2 M12 5a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",sheilta:"M4 5h16v12H9l-5 4z M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4 M12 15h.01",help:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M9 9a3 3 0 1 1 4 3c-1 1-1 2-1 2m0 3h.01",history:"M4 6v6h6 M4 12a8 8 0 1 1 2 6 M12 8v5l3 2",create:"M3 6h7l2 2h9v12H3z M12 11v6 M9 14h6",welcome:"M5 20V4h11v16 M3 20h18 M12 12h.01 M19 8l3 4-3 4",chevron:"m9 6 6 6-6 6",back:"M5 12h14 M12 5l7 7-7 7",send:"M3 3l18 9-18 9 4-9-4-9z M7 12h14",attach:"M8 12l7-7a4 4 0 0 1 6 6L10 22a6 6 0 0 1-8-8L13 3 M6 16l9-9",reply:"M10 7 4 13l6 6 M4 13h10a6 6 0 0 1 6 6",check:"m5 12 4 4L19 6",close:"M6 6l12 12M18 6 6 18",refresh:"M20 7v5h-5 M20 12a8 8 0 1 0-2 5",messages:"M4 5h16v12H9l-5 4z",alerts:"M6 16h12l-2-3V9a4 4 0 0 0-8 0v4z M10 20h4"};
export const SYMBOL_PATHS=Object.freeze({...paths,...extras});
export function semanticIcon(doc,name){
 const ns="http://www.w3.org/2000/svg",svg=doc.createElementNS(ns,"svg"),p=doc.createElementNS(ns,"path");
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");svg.setAttribute("focusable","false");svg.dataset.symbol=Object.hasOwn(SYMBOL_PATHS,name)?name:"tools";
 p.setAttribute("d",SYMBOL_PATHS[svg.dataset.symbol]);svg.append(p);return svg;
}
export function decorateAction(button,{kind="secondary",symbol=null,iconOnly=false}={}){
 if(!["primary","secondary","tertiary","destructive"].includes(kind))throw new TypeError("Unknown action kind");
 button.dataset.actionKind=kind;
 if(symbol){const svg=semanticIcon(button.ownerDocument,symbol);svg.classList.add("palma-action-symbol");if(iconOnly){const label=button.textContent;button.setAttribute("aria-label",label);button.textContent="";button.title=label;}button.prepend(svg);}
 return button;
}
