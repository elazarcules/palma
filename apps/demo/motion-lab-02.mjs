import {JOURNEYS,OUTCOMES,MAX_STEP,nextStep,stepView,normalizeAmount} from "./motion-lab-02-model.mjs";
import {bindSurfaceDrag} from "./packages/design-system/flow.mjs";
const $=id=>document.getElementById(id),root=document.documentElement,comparison=$("comparison");
let step=0,amount="2400.00",expanded=false,docked=true,disposers=[];
const stages=[...comparison.querySelectorAll(".batch-stage")];
// Persistent synthetic DOM for each stage; only the scene text and target geometry change.
for(const stage of stages){
 stage.innerHTML='<h3 class="batch-heading"></h3><p class="batch-context"></p><div class="batch-anchor" aria-hidden="true"><span>עוגן הכרטיס</span></div><div class="batch-neighbor" aria-hidden="true"><div><span class="neighbor-kicker">הקשר · דוגמה</span><strong class="neighbor-title"></strong></div><div><span class="neighbor-kicker">מרחב עבודה</span><strong class="neighbor-subtitle"></strong></div></div><section class="batch-surface" aria-label="משטח ניסוי"><div class="batch-tools"><button class="batch-handle" type="button" aria-expanded="false"><span class="batch-grip" aria-hidden="true"></span><span class="batch-handle-text">הרחבת משטח</span></button><button class="batch-return" type="button">חזרה לכרטיס</button></div><div class="batch-brand" aria-hidden="true"><span class="batch-palm"></span></div><h4 class="batch-title"></h4><p class="batch-description"></p><label class="batch-money" hidden>סכום דוגמה (₪)<input type="text" inputmode="decimal" maxlength="10" autocomplete="off" dir="ltr" value="2400.00"></label><p class="batch-error" hidden>יש להזין סכום חיובי, עד שתי ספרות עשרוניות.</p><div class="batch-details" aria-hidden="true"><span></span><span></span></div><button class="batch-action" type="button"></button></section>';
 stage.querySelector(".batch-handle").addEventListener("click",()=>setExpanded(!expanded));
 stage.querySelector(".batch-return").addEventListener("click",()=>{resetGestures();setDocked(!docked);});
 stage.querySelector(".batch-surface").addEventListener("keydown",e=>{
  if(e.key!=="Escape"||e.defaultPrevented||e.isComposing||$("journey").value==="identity"||docked)return;
  e.preventDefault();resetGestures();setDocked(true);stage.querySelector(".batch-return").focus({preventScroll:true});
 });
 stage.querySelector(".batch-action").addEventListener("click",()=>advance());
 stage.querySelector("input").addEventListener("input",e=>{amount=e.target.value;for(const peer of stages){const input=peer.querySelector("input");if(input!==e.target)input.value=amount;}apply();});
}
// Keep source/target geometry independent of business step. Measure the real slot,
// not an old screenshot or arbitrary screen coordinate. A live DOM node owns the form.
function syncAnchors(){
 for(const stage of stages){
  const slot=stage.querySelector(".batch-anchor");
  if(!slot.getClientRects().length)continue;
  const base=stage.getBoundingClientRect(),a=slot.getBoundingClientRect(),rtl=getComputedStyle(stage).direction==="rtl";
  const left=a.left-base.left-stage.clientLeft,top=a.top-base.top-stage.clientTop;
  const right=stage.clientWidth-left-a.width,bottom=stage.clientHeight-top-a.height;
  for(const [name,value] of [["top",top],["start",rtl?right:left],["end",rtl?left:right],["bottom",bottom]]){
   const key="--batch-anchor-"+name,v=Math.max(0,value)+"px";
   if(stage.style.getPropertyValue(key)!==v)stage.style.setProperty(key,v);
  }
 }
}
function setDocked(value){
 docked=!!value;expanded=false;apply();
}
function setExpanded(value){
 expanded=!!value;
 if(expanded)docked=false;
 else if(step===0)docked=true;
 apply();
}
function clearDrag(){
 for(const stage of stages){stage.removeAttribute("data-dragging");stage.style.removeProperty("--batch-drag");}
}
function resetGestures(){
 for(const dispose of disposers)dispose();
 disposers=[];clearDrag();
 for(const stage of stages){
  const handle=stage.querySelector(".batch-handle");
  disposers.push(bindSurfaceDrag(handle,{
   isOpen:()=>expanded,
   allowed:()=>!handle.hidden&&$("journey").value!=="identity"&&!document.hidden,
   preview:(offset)=>{
    if(root.dataset.motion==="reduce"||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    // A remains a static control; only B follows the pointer.
    const b=stages[1];b.dataset.dragging="true";b.style.setProperty("--batch-drag",offset+"px");
   },
   finish:(commit)=>{clearDrag();if(commit)setExpanded(!expanded);}
  }));
 }
}
function preferences(){
 resetGestures();
 root.dataset.theme=$("theme").value;root.dataset.motion=$("reduce").checked?"reduce":"normal";root.dataset.speed=$("speed").value;
 comparison.dir=$("direction").value;comparison.dataset.width=$("width").value;syncAnchors();
}
function apply(){
 const journey=$("journey").value,outcome=$("outcome").value,j=JOURNEYS[journey],view=stepView(journey,step,outcome);
 const invalid=view.money&&normalizeAmount(amount)===null;
 for(const stage of stages){
  stage.dataset.journey=journey;stage.dataset.step=String(step);stage.dataset.kind=view.kind;stage.dataset.expanded=String(expanded);stage.dataset.docked=String(docked&&journey!=="identity");
  const handle=stage.querySelector(".batch-handle"),tools=stage.querySelector(".batch-tools"),returnButton=stage.querySelector(".batch-return");
  if(journey==="identity"&&tools.contains(document.activeElement))$("next").focus();
  tools.hidden=journey==="identity";handle.hidden=journey==="identity";
  returnButton.textContent=docked?"פתיחת משטח":"חזרה לכרטיס";returnButton.setAttribute("aria-pressed",String(!docked));handle.setAttribute("aria-expanded",String(expanded));
  handle.querySelector(".batch-handle-text").textContent=expanded?"כיווץ משטח":"הרחבת משטח";
  stage.querySelector(".neighbor-title").textContent=j.context;
  stage.querySelector(".neighbor-subtitle").textContent=journey==="card"?"פעילות אחרונה · דוגמה":"סקירה · דוגמה";
  stage.querySelector(".batch-heading").textContent=j.title;
  stage.querySelector(".batch-context").textContent=j.context;
  stage.querySelector(".batch-title").textContent=view.title;
  stage.querySelector(".batch-description").textContent=view.description;
  stage.querySelector(".batch-brand").hidden=journey!=="identity";
  const money=stage.querySelector(".batch-money"),input=money.querySelector("input"),button=stage.querySelector(".batch-action");
  if(!view.money&&money.contains(document.activeElement))button.focus();
  money.hidden=!view.money;input.readOnly=step===2&&journey!=="sheilta";input.setAttribute("aria-invalid",String(invalid));
  stage.querySelector(".batch-error").hidden=!invalid;
  button.textContent=view.action;button.disabled=invalid;
 }
 syncAnchors();
 $("previous").disabled=step===0;$("next").disabled=invalid;
 $("status").textContent=(step+1)+" / "+(MAX_STEP+1)+" · "+view.title+(view.resolved?" · "+view.description:"");
}
function advance(){
 const view=stepView($("journey").value,step,$("outcome").value);
 if(view.money&&normalizeAmount(amount)===null)return;
 resetGestures();step=view.blocked||step===MAX_STEP?0:nextStep(step,1);expanded=false;docked=step===0;apply();
}
function reset(){resetGestures();expanded=false;docked=true;step=0;amount="2400.00";for(const stage of stages)stage.querySelector("input").value=amount;apply();}
$("journey").addEventListener("change",reset);
$("outcome").addEventListener("change",()=>{if($("journey").value==="identity"&&step>2&&$("outcome").value!=="success")step=2;apply();});
for(const id of ["theme","reduce","speed","direction","width"])$(id).addEventListener("change",preferences);
$("next").addEventListener("click",advance);
$("previous").addEventListener("click",()=>{resetGestures();expanded=false;step=nextStep(step,-1);docked=step===0;apply();});
$("reset").addEventListener("click",reset);
document.addEventListener("visibilitychange",()=>{if(document.hidden)clearDrag();if(document.hidden)for(const a of document.getAnimations())try{a.finish();}catch{}});
const motionPreference=matchMedia("(prefers-reduced-motion: reduce)");
motionPreference.addEventListener?.("change",resetGestures);
preferences();apply();
if(typeof ResizeObserver==="function"){const observer=new ResizeObserver(syncAnchors);for(const stage of stages){observer.observe(stage);observer.observe(stage.querySelector(".batch-anchor"));}}
window.addEventListener("resize",syncAnchors);
