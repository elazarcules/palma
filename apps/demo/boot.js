// Palma Growth — articulated centerline geometry; no dash reveal or alpha morph.
function palmaGrowthPose(progress){
 const p=Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0));
 const clamp=x=>Math.max(0,Math.min(1,x)), smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
 const out=x=>1-(1-clamp(x))**3, f=x=>String(+x.toFixed(5));
 const canonical=['M16 28V4','M16 15C11 13 7.8 16.5 6 20.5','M16 15C21 13 24.2 16.5 26 20.5','M16 12C12 7 7 7 3.5 10','M16 12C20 7 25 7 28.5 10'];
 if(p===1)return canonical.map(d=>({d,width:3.6}));
 const length=24*out(p/.72), top=28-length;
 // Small elastic bend; root remains fixed. Exact quadratic spine represented by cubics.
 const bend=1.15*Math.sin(2*Math.PI*p)*Math.sin(Math.PI*p);
 const x=y=>16+bend*((28-y)/24)**2;
 const dx=y=>-2*bend*(28-y)/(24*24);
 const xy=(a,b)=>f(a)+' '+f(b);
 const section=(a,b)=>{const h=b-a;return 'C'+xy(x(a)+dx(a)*h/3,a+h/3)+' '+xy(x(b)-dx(b)*h/3,b-h/3)+' '+xy(x(b),b);};
 const stops=[15,12].filter(y=>y>top);stops.push(top);
 let d='M16 28',last=28;for(const y of stops){d+=section(last,y);last=y;}
 const paths=[{d,width:3.6*smooth(p/.12)}];
 const branch=(y,side,v,start)=>{
  const anchorY=Math.max(y,top),ax=x(anchorY);
  const a=length>=28-y?smooth((p-start)/(1-start)):0;
  // Emerging fronds curl upwards, then relax outwards in a shared arc.
  const angle=side*(-1)*(1-a)*(y===15?1.28:0.97),c=Math.cos(angle),s=Math.sin(angle);
  const coords=v.map(([vx,vy])=>xy(ax+a*(side*vx*c-vy*s),anchorY+a*(side*vx*s+vy*c)));
  return {d:'M'+xy(ax,anchorY)+'C'+coords.join(' '),width:3.6*smooth(a/.32)};
 };
 paths.push(branch(15,-1,[[5,-2],[8.2,1.5],[10,5.5]],.29),branch(15,1,[[5,-2],[8.2,1.5],[10,5.5]],.29));
 paths.push(branch(12,-1,[[4,-5],[9,-5],[12.5,-2]],.43),branch(12,1,[[4,-5],[9,-5],[12.5,-2]],.43));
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
  var pref=JSON.parse(localStorage.getItem("palma-appearance-v1")||"null");
  if(pref&&pref.motion===false)root.dataset.motion="reduce";
  var theme=localStorage.getItem("palma-theme");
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
    mark&&stack&&progress>0&&progress<1&&panel.dataset.growthStage!=="static";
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
   cleanupTimer=setTimeout(cleanup,240);
   window.addEventListener("pointerdown",cleanup,true);window.addEventListener("keydown",cleanup,true);
   document.addEventListener("visibilitychange",cleanup,{once:true});mq.addEventListener("change",cleanup,{once:true});
   function complete(now){
    if(ended)return;if(document.hidden||reduced()){cleanup();return;}
    var t=Math.min(1,Math.max(0,(now-finishStart)/200));
    paint(clone,from+(1-from)*t*t*(3-2*t));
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
