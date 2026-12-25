// Native scroll is the fallback, not a simulated interaction. No network or tracking.
for(const host of document.querySelectorAll("[data-hero]")){
 const track=host.querySelector(".story-track"),controls=host.querySelector(".story-controls"),toggle=host.querySelector("[data-toggle]"),cards=[...track.children],mq=matchMedia("(prefers-reduced-motion: reduce)");
 if(cards.length<2)continue;
 let enabled=!mq.matches,visible=true,hover=false,focused=false,timer=null,settle=null,index=0,clones=[];
 function clear(){clearTimeout(timer);clearTimeout(settle);timer=settle=null;}
 function label(){toggle.textContent=enabled?toggle.dataset.pause:toggle.dataset.play;host.dataset.autoplay=String(enabled);}
 function canRun(){return enabled&&!mq.matches&&!document.hidden&&visible&&!hover&&!focused;}
 function position(el){return el.offsetLeft-track.firstElementChild.offsetLeft;}
 function nearest(){let best=0;for(let i=1;i<cards.length;i++)if(Math.abs(position(cards[i])-track.scrollLeft)<Math.abs(position(cards[best])-track.scrollLeft))best=i;return best;}
 function schedule(){clearTimeout(timer);timer=null;if(canRun())timer=setTimeout(()=>move(1,true),3200);}
 function removeClones(){if(clones[0]&&track.scrollLeft>=position(clones[0])-4)track.scrollTo({left:0,behavior:"instant"});for(const c of clones)c.remove();clones=[];}
 function addClones(){if(clones.length||!enabled||mq.matches)return;for(const source of cards.slice(0,2)){const c=source.cloneNode(true);c.setAttribute("aria-hidden","true");c.inert=true;c.dataset.clone="true";track.append(c);clones.push(c);}}
 function stop(){enabled=false;clear();track.scrollTo({left:track.scrollLeft,behavior:"instant"});removeClones();index=nearest();label();}
 function move(step,automatic=false){
  clear();index=nearest();
  if(automatic&&index===cards.length-1&&clones[0]){
   track.scrollTo({left:position(clones[0]),behavior:"smooth"});
   settle=setTimeout(()=>{if(!canRun())return;track.scrollTo({left:0,behavior:"instant"});index=0;schedule();},850);return;
  }
  index=(index+step+cards.length)%cards.length;
  track.scrollTo({left:position(cards[index]),behavior:mq.matches?"instant":"smooth"});schedule();
 }
 // One duplicate carries only decorative public content, not focusable or announced content.
 addClones();
 function hold(){clear();track.scrollTo({left:track.scrollLeft,behavior:"instant"});if(clones[0]&&track.scrollLeft>=position(clones[0])-4)track.scrollTo({left:0,behavior:"instant"});}
 host.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse"){hover=true;hold();}});host.addEventListener("pointerleave",()=>{hover=false;schedule();});
 host.addEventListener("focusin",()=>{focused=true;hold();});host.addEventListener("focusout",e=>{if(!host.contains(e.relatedTarget)){focused=false;schedule();}});
 track.addEventListener("pointerdown",stop,{passive:true});track.addEventListener("wheel",stop,{passive:true});track.addEventListener("keydown",stop);
 host.querySelector("[data-prev]").addEventListener("click",()=>{stop();move(-1);});host.querySelector("[data-next]").addEventListener("click",()=>{stop();move(1);});
 toggle.addEventListener("click",()=>{if(enabled)stop();else if(!mq.matches){enabled=true;addClones();label();schedule();}});
 mq.addEventListener("change",()=>{if(mq.matches)stop();toggle.disabled=mq.matches;});toggle.disabled=mq.matches;
 document.addEventListener("visibilitychange",()=>{if(document.hidden)hold();else schedule();});
 window.addEventListener("resize",()=>{hold();index=nearest();schedule();});
 if("IntersectionObserver" in window)new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(!visible)hold();else schedule();},{threshold:.1}).observe(host);
 controls.hidden=false;label();schedule();
}
