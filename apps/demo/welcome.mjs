import {createPreferenceScopes,browserDeviceId} from "./packages/design-system/preference-scopes.mjs";
import {initialEntry,entryTransition} from "./packages/design-system/identity-preview.mjs";
import {applyBehaviorProfile,surfaceDuration} from "./packages/design-system/surface-behavior.mjs";
import {animateVisual,cancelMotion,motionEnter} from "./packages/design-system/flow.mjs";
import {appearancePreferences} from "./packages/design-system/appearance.mjs";
import {createSense,createWebTone} from "./packages/design-system/sense.mjs";
const $=id=>document.getElementById(id),root=document.documentElement,mark=document.querySelector(".welcome-mark");
const sections=["entry","step","consent","complete"],media=matchMedia("(prefers-reduced-motion: reduce)");
let state=initialEntry(),appearance=appearancePreferences(),prefs=null;
try{const actor="10000000-0000-0000-0000-000000000003",scoped=createPreferenceScopes({storage:localStorage,actor,deviceId:browserDeviceId(localStorage)});if(localStorage.getItem("palma-preferences-v2:"+actor)){appearance=scoped.read("appearance");prefs=scoped.read("experience");const theme=scoped.read("theme");if(theme!=="system")root.dataset.theme=theme;}else{appearance=appearancePreferences(JSON.parse(localStorage.getItem("palma-appearance-v1")??"null"));prefs=JSON.parse(localStorage.getItem("palma-experience-v1")??"null");}}catch{}
root.dataset.motion=appearance.motion?"full":"reduce";
const tone=createWebTone(),sense=createSense({play:tone.play,stopSound:tone.stop});
// Web cannot verify OS silent mode. Only explicit stored opt-in with silent-mode
// override permits feedback here. Never use a verified-success cue for a demo.
sense.configure({haptics:prefs?.haptics===true&&prefs?.respectSilent===false,sound:prefs?.sound===true&&prefs?.respectSilent===false,respectSilent:prefs?.respectSilent!==false});
function feedback(event){if(prefs?.sound===true&&prefs?.respectSilent===false)tone.prime();sense.emit(event,{userInitiated:true});}
for(const id of sections)applyBehaviorProfile($(id),"identity");
applyBehaviorProfile(mark,"signature");
function stopVisuals(){cancelMotion(document.querySelector(".welcome-content"));}
function wake(){
 if(!appearance.dynamicLogo||!appearance.motion||media.matches||document.hidden)return;
 const duration=surfaceDuration(mark,360);
 animateVisual(mark,[{transform:"scale(.30,.12)"},{transform:"scale(.95,1.12)",offset:.56},{transform:"scale(1.04,.96) rotate(-2deg)",offset:.75},{transform:"scale(.99,1.02) rotate(1deg)",offset:.9},{transform:"none"}],{duration,easing:"cubic-bezier(.2,.8,.2,1)"});
 for(const [i,path] of [...mark.querySelectorAll("path")].entries()){
  animateVisual(path,[{strokeDashoffset:1},{strokeDashoffset:0}],{delay:i===0?0:Math.round(duration*(i<3?.22:.33)),duration:Math.round(duration*(i===0?.55:.65)),fill:"backwards",easing:"cubic-bezier(.2,.8,.2,1)"});
 }
}
function render({focus=false,animate=false}={}){
 for(const id of sections)$(id).hidden=id!==state.step;
 document.querySelector(".welcome").dataset.identityStep=state.step;
 const p=state.provider;
 if(p){
  $("step-title").textContent=p==="Email OTP"?"קוד חד־פעמי":p==="Passkey"?"אימות באמצעות המכשיר":"המשך עם "+p;
  $("step-detail").textContent=p==="Email OTP"?"במוצר הפעיל יישלח קוד לכתובת המאומתת.":p==="Passkey"?"במוצר הפעיל ייפתח חלון האימות של מערכת ההפעלה.":"במוצר הפעיל ייפתח מנגנון ההתחברות הרשמי של הספק. זו אינה התחברות אמיתית.";
 }
 $("otp-panel").hidden=p!=="Email OTP";
 $("terms").checked=state.terms;$("marketing").checked=state.marketing;$("finish").disabled=!state.terms;
 const msg=state.outcome==="failure"?"התרחיש המדומה נכשל. לא בוצע אימות. אפשר לחזור לאפשרויות הכניסה.":state.outcome==="unknown"?"תוצאה מדומה לא ידועה. לא התקבל אימות; אין ניסיון חוזר אוטומטי.":"";
 $("step-status").textContent=msg;$("step-status").hidden=!msg;
 if(focus)$(state.step+"-title").focus({preventScroll:true});
 if(animate)motionEnter($(state.step),"context");
}
function act(event,value,{cue=null}={}){
 const prior=state,next=entryTransition(state,event,value);if(next===prior)return;
 const changed=prior.step!==next.step;
 if(changed)stopVisuals();
 state=next;
 if(changed)$("entry-outcome").value="success";
 render({focus:changed,animate:changed});if(cue)feedback(cue);
}
function reset(){stopVisuals();sense.stop();state=initialEntry();$("entry-outcome").value="success";render();}
for(const button of document.querySelectorAll("[data-provider]"))button.addEventListener("click",()=>act("select",button.dataset.provider,{cue:"selection"}));
$("email-entry").addEventListener("click",()=>act("select","Email OTP",{cue:"selection"}));
$("back-entry").addEventListener("click",()=>act("back"));
$("simulate").addEventListener("click",()=>act("simulate",$("entry-outcome").value,{cue:"selection"}));
$("terms").addEventListener("change",()=>act("terms",$("terms").checked));
$("marketing").addEventListener("change",()=>act("marketing",$("marketing").checked));
$("finish").addEventListener("click",()=>act("finish",null,{cue:"commit"}));
$("back-consent").addEventListener("click",()=>act("back"));
$("restart").addEventListener("click",()=>act("reset"));
document.addEventListener("visibilitychange",()=>{if(document.hidden)reset();});
media.addEventListener?.("change",()=>{if(media.matches)stopVisuals();});
addEventListener("pagehide",reset);
addEventListener("pageshow",e=>{if(e.persisted)reset();});
render();wake();
