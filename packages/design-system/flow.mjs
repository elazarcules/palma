// Visual-only utilities. Never delay ready content or capture old sensitive frames.
export function skeleton(root,{label="טוען מידע",delay=120}={}){
 const doc=root.ownerDocument;root.setAttribute("aria-busy","true");let active=true,node;
 const timer=setTimeout(()=>{if(!active)return;node=doc.createElement("div");node.className="palma-skeleton";node.setAttribute("aria-hidden","true");for(let i=0;i<4;i++)node.append(doc.createElement("span"));root.append(node);},delay);
 return ()=>{if(!active)return;active=false;clearTimeout(timer);node?.remove();root.removeAttribute("aria-busy");};
}
const reduced=()=>globalThis.document?.documentElement?.dataset.motion==="reduce"||(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches??true);
export function glide(nav,{animate=true}={}){
 const selected=nav.querySelector('[aria-current="page"]');let mark=nav.querySelector(".palma-glide-marker");
 if(!mark){mark=nav.ownerDocument.createElement("span");mark.className="palma-glide-marker";mark.setAttribute("aria-hidden","true");nav.prepend(mark);}
 if(!selected||!nav.getClientRects().length){mark.hidden=true;return;}
 const prev=mark.hidden?null:mark.getBoundingClientRect(),base=nav.getBoundingClientRect(),target=selected.getBoundingClientRect();
 mark.getAnimations?.().forEach(a=>a.cancel());mark.hidden=false;const x=target.left-base.left,y=target.top-base.top;mark.style.width=target.width+"px";mark.style.height=target.height+"px";mark.style.transform="translate("+x+"px,"+y+"px)";
 if(animate&&!reduced()&&prev?.width&&mark.animate){const dx=prev.left-base.left,dy=prev.top-base.top;mark.animate([{transform:"translate("+dx+"px,"+dy+"px)"},{transform:mark.style.transform}],{duration:240,easing:"cubic-bezier(.2,.8,.2,1)"});}
}
export function reveal(root,{animate=true}={}){root.getAnimations?.().forEach(a=>a.cancel());if(animate&&!reduced()&&root.animate)root.animate([{opacity:.86,transform:"translateY(2px)"},{opacity:1,transform:"none"}],{duration:140,easing:"ease-out"});}
export function cancelMotion(root){root.getAnimations?.({subtree:true}).forEach(a=>a.cancel());}

/** Enhance an existing native input. Must be placed inside its original label. */
export function motionControl(input,kind=input.type){
 if(!["switch","checkbox","radio"].includes(kind)||input.type!==(kind==="radio"?"radio":"checkbox"))throw new TypeError("Unsupported native control");
 const doc=input.ownerDocument,root=doc.createElement("span"),visual=doc.createElement("span");
 root.className="palma-control";root.dataset.kind=kind;input.classList.add("palma-control-input");
 if(kind==="switch")input.setAttribute("role","switch");
 visual.className="palma-control-visual";visual.setAttribute("aria-hidden","true");
 if(kind==="checkbox"){
  const ns="http://www.w3.org/2000/svg",svg=doc.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 20 20");
  for(const [cls,d] of [["palma-check-stroke","M4 10l4 4 8-9"],["palma-mixed-stroke","M5 10h10"]]){
   const p=doc.createElementNS(ns,"path");p.setAttribute("class",cls);p.setAttribute("d",d);p.setAttribute("pathLength","1");svg.append(p);
  }visual.append(svg);
 }
 root.append(input,visual);return root;
}
