// Palma Growth 2.1 — articulated growth, tension, snap and damped recovery.
// p is a choreography coordinate, NOT measured loading progress.
function palmaGrowthPose(progress){
 const p=Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0));
 const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
 const f=x=>String(+x.toFixed(5)),xy=(a,b)=>f(a)+' '+f(b);
 const canonical=['M16 28V4','M16 15C11 13 7.8 16.5 6 20.5','M16 15C21 13 24.2 16.5 26 20.5','M16 12C12 7 7 7 3.5 10','M16 12C20 7 25 7 28.5 10'];
 if(p===1)return canonical.map(d=>({d,width:3.6}));
 // [phase, axial length, crown spread, elastic bend, residual tip curl]
 const keys=[[0,0,.72,0,0],[.10,.12,.72,0,0],[.26,.58,.76,.7,0],[.43,.92,.90,-.55,0],[.60,1.12,1.04,.4,0],[.74,1.27,.82,-.18,0],[.82,1.27,.82,0,0],[.88,.92,1.13,.72,.19],[.93,1.045,.95,-.38,-.10],[.97,.99,1.02,.12,.035],[1,1,1,0,0]];
 let i=1;while(i<keys.length-1&&p>keys[i][0])i++;
 const a=keys[i-1],b=keys[i],u=clamp((p-a[0])/(b[0]-a[0]));
 // Rapid contraction through the middle of the snap; soft holds and diminishing rebounds.
 const e=smooth(u),[stretch,spread,bend,curl]=a.slice(1).map((v,j)=>v+(b[j+1]-v)*e);
 const Y=y=>28+(y-28)*stretch,X=y=>16+bend*((28-y)/24)**2;
 const derivative=y=>-2*bend*(28-y)/576;
 const section=(a,b)=>{const h=b-a;return 'C'+xy(X(a)+derivative(a)*h/3,Y(a+h/3))+' '+xy(X(b)-derivative(b)*h/3,Y(b-h/3))+' '+xy(X(b),Y(b));};
 const trunk='M16 28'+section(28,15)+section(15,12)+section(12,4);
 const w=3.6/Math.sqrt(Math.max(.78,stretch));
 const paths=[{d:trunk,width:w*smooth(p/.10)}];
 function branch(y,side,points,start,end){
  const g=smooth((p-start)/(end-start)),ax=X(y),ay=Y(y);
  // Tips unfold from their moving joint; mirrored curl, not rotation of the complete logo.
  const theta=side*(-(1-g)*(y===15?1.13:.85)+curl*(y===15?1:.75)),c=Math.cos(theta),s=Math.sin(theta);
  const coords=points.map(([vx,vy])=>{const x=side*vx*spread,y=vy*(1+.55*(stretch-1));return xy(ax+g*(x*c-y*s),ay+g*(x*s+y*c));});
  return {d:'M'+xy(ax,ay)+'C'+coords.join(' '),width:w*smooth(g/.30)};
 }
 paths.push(branch(15,-1,[[5,-2],[8.2,1.5],[10,5.5]],.24,.68),branch(15,1,[[5,-2],[8.2,1.5],[10,5.5]],.24,.68));
 paths.push(branch(12,-1,[[4,-5],[9,-5],[12.5,-2]],.36,.75),branch(12,1,[[4,-5],[9,-5],[12.5,-2]],.36,.75));
 return paths;
}
// Classic external bootstrap: works even if the module graph fails to load.
(function(){
 if(typeof document==="undefined")return;
 var root=document.documentElement, panel=document.getElementById("startup-status");
 var message=document.getElementById("startup-message"), retry=document.getElementById("startup-retry");
 if(!panel||!message||!retry)return;
 var ready=false,failed=false,timer,slowTimer,start=performance.now();
 // Apply persisted appearance before the module is available. No settings are written here.
 try{
  var profile=JSON.parse(localStorage.getItem("palma-preferences-v2:10000000-0000-0000-0000-000000000003")||"null"),device=localStorage.getItem("palma-device-v1"),override=profile&&profile.devices&&profile.devices[device];
  var pref=profile?(override&&override.appearance||profile.account&&profile.account.appearance):JSON.parse(localStorage.getItem("palma-appearance-v1")||"null");
  if(pref&&pref.motion===false)root.dataset.motion="reduce";
  var theme=profile?(override&&override.theme||profile.account&&profile.account.theme):localStorage.getItem("palma-theme");
  if(theme==="light"||theme==="dark")root.dataset.theme=theme;
 }catch{}
 var mark=panel.querySelector(".palma-growth-mark"),stack=panel.querySelector(".palma-growth-stack");
 var mq=matchMedia("(prefers-reduced-motion: reduce)"), growthFrame=0,progress=0;
 function reduced(){return root.dataset.motion==="reduce"||mq.matches;}
 function paint(target,p){
  var nodes=target.querySelectorAll("path"),pose=palmaGrowthPose(p);
  if(nodes.length!==pose.length)return false;
  pose.forEach(function(q,i){nodes[i].setAttribute("d",q.d);nodes[i].setAttribute("stroke-width",String(q.width));});
  return true;
 }
 function stopGrowth(){cancelAnimationFrame(growthFrame);growthFrame=0;}
 function settle(){
  stopGrowth();
  if(!mark||ready||failed)return;
  progress=reduced()?1:.82;paint(mark,progress);
  panel.dataset.growthStage=reduced()?"static":"waiting";
 }
 function onVisibility(){if(document.hidden)settle();}
 function onPreference(){if(reduced()||!growthFrame)settle();}
 function releaseGrowthListeners(){
  stopGrowth();document.removeEventListener("visibilitychange",onVisibility);
  mq.removeEventListener("change",onPreference);
 }
 function grow(now){
  if(ready||failed)return;
  if(reduced()||document.hidden){settle();return;}
  progress=Math.min(.82,.82*Math.max(0,now-start)/1050);
  paint(mark,progress);
  if(progress>=.82){growthFrame=0;panel.dataset.growthStage="waiting";return;}
  growthFrame=requestAnimationFrame(grow);
 }
 function fail(){
  if(ready||failed)return;
  failed=true;clearTimeout(timer);clearTimeout(slowTimer);releaseGrowthListeners();
  root.setAttribute("data-boot","failed");panel.dataset.phase="failed";
  panel.hidden=false;
  message.textContent="טעינת פאלמה לא הושלמה. אפשר לטעון את הגרסה מחדש.";
  retry.hidden=false;
 }
 function finish(){
  if(ready)return;
  ready=true;clearTimeout(timer);clearTimeout(slowTimer);releaseGrowthListeners();
  var show=!failed&&performance.now()-start>=120&&!document.hidden&&!reduced()&&
    mark&&stack&&progress>=.74&&progress<1&&panel.dataset.growthStage!=="static";
  panel.hidden=true;
  if(!show)return;
  try{
   var overlay=document.createElement("div");
   overlay.className="palma-growth palma-growth-finish";overlay.setAttribute("aria-hidden","true");
   var visual=stack.cloneNode(true),clone=visual.querySelector(".palma-growth-mark");
   visual.querySelectorAll("button,noscript").forEach(function(node){node.remove();});
   visual.querySelectorAll("[id]").forEach(function(node){node.removeAttribute("id");});
   overlay.append(visual);document.body.append(overlay);
   var cleanupTimer,frame=0,ended=false,from=progress,finishStart=performance.now();
   function cleanup(){
    if(ended)return;ended=true;clearTimeout(cleanupTimer);cancelAnimationFrame(frame);overlay.remove();
    window.removeEventListener("pointerdown",cleanup,true);window.removeEventListener("keydown",cleanup,true);
    document.removeEventListener("visibilitychange",cleanup);mq.removeEventListener("change",cleanup);
   }
   cleanupTimer=setTimeout(cleanup,280);
   window.addEventListener("pointerdown",cleanup,true);window.addEventListener("keydown",cleanup,true);
   document.addEventListener("visibilitychange",cleanup,{once:true});mq.addEventListener("change",cleanup,{once:true});
   function complete(now){
    if(ended)return;if(document.hidden||reduced()){cleanup();return;}
    var t=Math.min(1,Math.max(0,(now-finishStart)/240));
    paint(clone,from+(1-from)*t);
    if(t<1)frame=requestAnimationFrame(complete);
    else frame=requestAnimationFrame(cleanup);
   }
   paint(clone,from);frame=requestAnimationFrame(complete);
  }catch{} // optional decoration must never break bootstrap
 }
 if(mark&&mark.querySelectorAll("path").length===5){
  document.addEventListener("visibilitychange",onVisibility);mq.addEventListener("change",onPreference);
  if(reduced()||document.hidden)settle();
  else{panel.dataset.growthStage="growing";paint(mark,0);growthFrame=requestAnimationFrame(grow);}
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
