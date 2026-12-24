import {JOURNEYS,OUTCOMES,MAX_STEP,nextStep,stepView,normalizeAmount} from "./motion-lab-02-model.mjs";
import {bindSurfaceDrag} from "./packages/design-system/flow.mjs";
const $=id=>document.getElementById(id),root=document.documentElement,comparison=$("comparison");
let step=0,amount="2400.00",expanded=false,disposers=[];
const stages=[...comparison.querySelectorAll(".batch-stage")];
// Persistent synthetic DOM for each stage; only the scene text and target geometry change.
for(const stage of stages){
 stage.innerHTML='<h3 class="batch-heading"></h3><p class="batch-context"></p><div class="batch-neighbor" aria-hidden="true"><div><span class="neighbor-kicker">הקשר · דוגמה</span><strong class="neighbor-title"></strong></div><div><span class="neighbor-kicker">מרחב עבודה</span><strong class="neighbor-subtitle"></strong></div></div><section class="batch-surface" aria-label="משטח ניסוי"><button class="batch-handle" type="button" aria-expanded="false"><span class="batch-grip" aria-hidden="true"></span><span class="batch-handle-text">הרחבת משטח</span></button><div class="batch-brand" aria-hidden="true"><span class="batch-palm"></span></div><h4 class="batch-title"></h4><p class="batch-description"></p><label class="batch-money" hidden>סכום דוגמה (₪)<input type="text" inputmode="decimal" maxlength="10" autocomplete="off" dir="ltr" value="2400.00"></label><p class="batch-error" hidden>יש להזין סכום חיובי, עד שתי ספרות עשרוניות.</p><div class="batch-details" aria-hidden="true"><span></span><span></span></div><button class="batch-action" type="button"></button></section>';
 stage.querySelector(".batch-handle").addEventListener("click",()=>setExpanded(!expanded));
 stage.querySelector(".batch-action").addEventListener("click",()=>advance());
 stage.querySelector("input").addEventListener("input",e=>{amount=e.target.value;for(const peer of stages){const input=peer.querySelector("input");if(input!==e.target)input.value=amount;}apply();});
}
function setExpanded(value){
 expanded=!!value;apply();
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
 comparison.dir=$("direction").value;comparison.dataset.width=$("width").value;
}
function apply(){
 const journey=$("journey").value,outcome=$("outcome").value,j=JOURNEYS[journey],view=stepView(journey,step,outcome);
 const invalid=view.money&&normalizeAmount(amount)===null;
 for(const stage of stages){
  stage.dataset.journey=journey;stage.dataset.step=String(step);stage.dataset.kind=view.kind;stage.dataset.expanded=String(expanded);
  const handle=stage.querySelector(".batch-handle");
  if(journey==="identity"&&document.activeElement===handle)$("next").focus();
  handle.hidden=journey==="identity";handle.setAttribute("aria-expanded",String(expanded));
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
 $("previous").disabled=step===0;$("next").disabled=invalid;
 $("status").textContent=(step+1)+" / "+(MAX_STEP+1)+" · "+view.title+(view.resolved?" · "+view.description:"");
}
function advance(){
 const view=stepView($("journey").value,step,$("outcome").value);
 if(view.money&&normalizeAmount(amount)===null)return;
 resetGestures();step=view.blocked||step===MAX_STEP?0:nextStep(step,1);expanded=false;apply();
}
function reset(){resetGestures();expanded=false;step=0;amount="2400.00";for(const stage of stages)stage.querySelector("input").value=amount;apply();}
$("journey").addEventListener("change",reset);
$("outcome").addEventListener("change",()=>{if($("journey").value==="identity"&&step>2&&$("outcome").value!=="success")step=2;apply();});
for(const id of ["theme","reduce","speed","direction","width"])$(id).addEventListener("change",preferences);
$("next").addEventListener("click",advance);
$("previous").addEventListener("click",()=>{resetGestures();expanded=false;step=nextStep(step,-1);apply();});
$("reset").addEventListener("click",reset);
document.addEventListener("visibilitychange",()=>{if(document.hidden)clearDrag();if(document.hidden)for(const a of document.getAnimations())try{a.finish();}catch{}});
const motionPreference=matchMedia("(prefers-reduced-motion: reduce)");
motionPreference.addEventListener?.("change",resetGestures);
preferences();apply();
