// Native scroll is the fallback, not a simulated interaction. No network or tracking.
for(const host of document.querySelectorAll("[data-hero]")){
 const track=host.querySelector(".story-track"),controls=host.querySelector(".story-controls"),toggle=host.querySelector("[data-toggle]"),cards=[...track.children],mq=matchMedia("(prefers-reduced-motion: reduce)");
 if(cards.length<2)continue;
 let enabled=!mq.matches,visible=true,hover=false,focused=false,timer=null,settle=null,index=0,clone=null;
 function clear(){clearTimeout(timer);clearTimeout(settle);timer=settle=null;}
 function label(){toggle.textContent=enabled?toggle.dataset.pause:toggle.dataset.play;host.dataset.autoplay=String(enabled);}
 function canRun(){return enabled&&!mq.matches&&!document.hidden&&visible&&!hover&&!focused;}
 function position(el){return el.offsetLeft-track.firstElementChild.offsetLeft;}
 function nearest(){let best=0;for(let i=1;i<cards.length;i++)if(Math.abs(position(cards[i])-track.scrollLeft)<Math.abs(position(cards[best])-track.scrollLeft))best=i;return best;}
 function schedule(){clearTimeout(timer);timer=null;if(canRun())timer=setTimeout(()=>move(1,true),3200);}
 function stop(){enabled=false;clear();track.scrollTo({left:track.scrollLeft,behavior:"instant"});if(clone&&track.scrollLeft>=position(clone)-4)track.scrollTo({left:0,behavior:"instant"});index=nearest();label();}
 function move(step,automatic=false){
  clear();index=nearest();
  if(automatic&&index===cards.length-1&&clone){
   track.scrollTo({left:position(clone),behavior:"smooth"});
   settle=setTimeout(()=>{if(!canRun())return;track.scrollTo({left:0,behavior:"instant"});index=0;schedule();},850);return;
  }
  index=(index+step+cards.length)%cards.length;
  track.scrollTo({left:position(cards[index]),behavior:mq.matches?"instant":"smooth"});schedule();
 }
 // One duplicate carries only decorative public content, not focusable or announced content.
 clone=cards[0].cloneNode(true);clone.setAttribute("aria-hidden","true");clone.inert=true;clone.dataset.clone="true";track.append(clone);
 function hold(){clear();track.scrollTo({left:track.scrollLeft,behavior:"instant"});if(clone&&track.scrollLeft>=position(clone)-4)track.scrollTo({left:0,behavior:"instant"});}
 host.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse"){hover=true;hold();}});host.addEventListener("pointerleave",()=>{hover=false;schedule();});
 host.addEventListener("focusin",()=>{focused=true;hold();});host.addEventListener("focusout",e=>{if(!host.contains(e.relatedTarget)){focused=false;schedule();}});
 track.addEventListener("pointerdown",stop,{passive:true});track.addEventListener("wheel",stop,{passive:true});track.addEventListener("keydown",stop);
 host.querySelector("[data-prev]").addEventListener("click",()=>{stop();move(-1);});host.querySelector("[data-next]").addEventListener("click",()=>{stop();move(1);});
 toggle.addEventListener("click",()=>{if(enabled)stop();else if(!mq.matches){enabled=true;label();schedule();}});
 mq.addEventListener("change",()=>{if(mq.matches)stop();toggle.disabled=mq.matches;});toggle.disabled=mq.matches;
 document.addEventListener("visibilitychange",()=>{if(document.hidden)hold();else schedule();});
 window.addEventListener("resize",()=>{hold();index=nearest();schedule();});
 if("IntersectionObserver" in window)new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(!visible)hold();else schedule();},{threshold:.1}).observe(host);
 controls.hidden=false;label();schedule();
}
