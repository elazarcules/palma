// Classic external bootstrap: works even if the module graph fails to load.
(function(){
 var root=document.documentElement, panel=document.getElementById("startup-status");
 var message=document.getElementById("startup-message"), retry=document.getElementById("startup-retry");
 if(!panel||!message||!retry)return;
 var ready=false,timer;
 function fail(){
  if(ready)return;
  root.setAttribute("data-boot","failed");
  panel.hidden=false;
  message.textContent="טעינת פאלמה לא הושלמה. אפשר לטעון את הגרסה מחדש.";
  retry.hidden=false;
 }
 function finish(){
  ready=true;clearTimeout(timer);panel.hidden=true;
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
 else timer=setTimeout(fail,15000);
})();
