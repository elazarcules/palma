// Classic external bootstrap: works even if the module graph fails to load.
(function(){
 var root=document.documentElement, panel=document.getElementById("startup-status");
 var message=document.getElementById("startup-message"), retry=document.getElementById("startup-retry");
 if(!panel||!message||!retry)return;
 var ready=false,failed=false,timer,slowTimer,start=performance.now();
 // Apply persisted appearance before the module is available. No settings are written here.
 try{
  var pref=JSON.parse(localStorage.getItem("palma-appearance-v1")||"null");
  if(pref&&pref.motion===false)root.dataset.motion="reduce";
  var theme=localStorage.getItem("palma-theme");
  if(theme==="light"||theme==="dark")root.dataset.theme=theme;
 }catch{}
 function fail(){
  if(ready||failed)return;
  failed=true;clearTimeout(timer);clearTimeout(slowTimer);
  root.setAttribute("data-boot","failed");panel.dataset.phase="failed";
  panel.hidden=false;
  message.textContent="טעינת פאלמה לא הושלמה. אפשר לטעון את הגרסה מחדש.";
  retry.hidden=false;
 }
 function finish(){
  if(ready)return;
  ready=true;clearTimeout(timer);clearTimeout(slowTimer);
  var mark=panel.querySelector(".palma-growth-mark"), stack=panel.querySelector(".palma-growth-stack");
  // Fast starts, background tabs, recovery and reduced motion skip the decorative exit.
  var show=!failed&&performance.now()-start>=120&&!document.hidden&&
    root.dataset.motion!=="reduce"&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&
    mark&&stack&&typeof mark.animate==="function";
  var offsets=show?Array.from(mark.querySelectorAll("path"),function(path){
   var s=getComputedStyle(path);return {strokeDashoffset:s.strokeDashoffset,opacity:s.opacity};
  }):[];
  panel.hidden=true; // actual ready state and content are never held by animation
  if(!show)return;
  try{
   var overlay=document.createElement("div");
   overlay.className="palma-growth palma-growth-finish";overlay.setAttribute("aria-hidden","true");
   var visual=stack.cloneNode(true);
   visual.querySelectorAll("button,noscript").forEach(function(node){node.remove();});
   visual.querySelectorAll("[id]").forEach(function(node){node.removeAttribute("id");});
   overlay.append(visual);document.body.append(overlay);
   var cleanupTimer;
   function cleanup(){
    clearTimeout(cleanupTimer);overlay.remove();
    window.removeEventListener("pointerdown",cleanup,true);window.removeEventListener("keydown",cleanup,true);
    document.removeEventListener("visibilitychange",cleanup);
   }
   cleanupTimer=setTimeout(cleanup,340);
   window.addEventListener("pointerdown",cleanup,true);window.addEventListener("keydown",cleanup,true);
   document.addEventListener("visibilitychange",cleanup,{once:true});
   overlay.querySelectorAll("path").forEach(function(path,i){
    path.animate([offsets[i],{strokeDashoffset:"0",opacity:1}],{duration:180,easing:"cubic-bezier(.2,.7,.4,1)",fill:"both"});
   });
   overlay.animate([{opacity:1},{opacity:0}],{delay:180,duration:120,fill:"forwards"}).addEventListener("finish",cleanup,{once:true});
  }catch{} // optional decoration must never break bootstrap
 }
 window.addEventListener("palma:ready",finish);
 window.addEventListener("error",function(event){
  if(!ready&&(event.message||(event.target&&event.target.tagName==="SCRIPT")))fail();
 },true);
 window.addEventListener("unhandledrejection",function(){if(!ready)fail();});
 retry.addEventListener("click",function(){
  var url=new URL(window.location.href);
  url.searchParams.set("reload",String(Date.now()));
  window.location.replace(url.href);
 });
 if(root.getAttribute("data-boot")==="ready")finish();
 else{
  slowTimer=setTimeout(function(){if(!ready&&!failed)message.textContent="פאלמה עדיין נטענת…";},6000);
  timer=setTimeout(fail,15000);
 }
})();
