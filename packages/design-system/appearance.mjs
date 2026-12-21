// Only non-sensitive presentation preferences are persisted.
export function appearancePreferences(value){
 return {material:value?.material!==false,dynamicLogo:value?.dynamicLogo!==false,motion:value?.motion!==false};
}
export function createBrandReveal(name,{rtl=()=>name.ownerDocument.documentElement.dir==="rtl",reduced=()=>false,schedule=setTimeout,unschedule=clearTimeout,coupled=false}={}){
 let timer=null,collapseTimer=null;
 function clear(){if(timer!==null){unschedule(timer);timer=null;}if(collapseTimer!==null){unschedule(collapseTimer);collapseTimer=null;}}
 function hide(){clear();if(coupled){name.dataset.geometry="closed";name.dataset.geometryMotion="off";}name.hidden=true;name.getAnimations?.().forEach(a=>a.cancel());}
 function show({animate=true}={}){
  clear();name.getAnimations?.().forEach(a=>a.cancel());
  const motion=animate&&!reduced()&&typeof name.animate==="function";
  if(coupled){name.dataset.geometryMotion=motion?"on":"off";name.dataset.geometry="open";}
  name.hidden=false;
  if(motion){
   const initial=rtl()?"inset(0 0 0 100%)":"inset(0 100% 0 0)";
   const letter=rtl()?"inset(0 0 0 78%)":"inset(0 78% 0 0)";
   name.animate([{clipPath:initial,opacity:0},{clipPath:"inset(0)",opacity:1,offset:.18},{clipPath:"inset(0)",opacity:1,offset:.74},{clipPath:letter,opacity:1,offset:.91},{clipPath:initial,opacity:0}],{duration:1350,easing:"ease-in-out",fill:"forwards"});
  }
  if(coupled&&motion)collapseTimer=schedule(()=>{collapseTimer=null;name.dataset.geometry="closed";},999);
  timer=schedule(hide,motion?1350:1000);
 }
 return {show,hide};
}
