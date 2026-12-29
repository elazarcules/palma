import {createPreferenceScopes,browserDeviceId} from "./packages/design-system/preference-scopes.mjs";
import {createFinanceWorkspace} from "./packages/design-system/finance-workspace.mjs";
import {NAV_LABELS,NAV_CHOICES,navigationPreferences,replaceMobileSlot,moveNavigationItem} from "./packages/design-system/navigation-preferences.mjs";
import {measureAnnouncement} from "./packages/design-system/announcement.mjs";
import {applySurface,pageHeading,pageSection,emptyWorkList} from "./packages/design-system/surface-system.mjs";
import {applyBehaviorProfile,applyAttentionProfile} from "./packages/design-system/surface-behavior.mjs";
import {mountFinanceComposer} from "./packages/design-system/finance-composer.mjs";
import {createInlineCardGroup,mountActionReview} from "./packages/design-system/surface-controller.mjs";
import {semanticLabel} from "./packages/design-system/semantic.mjs";
import {mountTools,mountConversation,mountChat} from "./experience-44.mjs";
import {createCommunication} from "./communication-model.mjs";
import {createSheiltaPreview} from "./sheilta-core.mjs";
import {mountSheilta} from "./sheilta-view.mjs";
import {mountFinancePreview} from "./packages/design-system/finance-preview.mjs";
import {attentionRoute,queueEvents} from "./packages/design-system/attention-policy.mjs";
import {createAttention,attentionCount} from "./packages/design-system/attention.mjs";
import {bindPullLadder,pullOffset,pullProgress} from "./packages/design-system/pull-ladder.mjs";
import {createWorktime} from "./packages/design-system/worktime.mjs";
import {mountWorktime,mountTimeDial} from "./packages/design-system/worktime-view.mjs";
import {createTimePicker} from "./packages/design-system/time-picker.mjs";
import {createScheduleSplit} from "./packages/design-system/schedule-split.mjs";
import {mountScheduleSplit} from "./packages/design-system/schedule-split-view.mjs";
import {createScheduleAdjustment} from "./packages/design-system/schedule-adjustment.mjs";
import {mountScheduleAdjustment} from "./packages/design-system/schedule-adjustment-view.mjs";
import {createElasticReveal,createEdgeReveal} from "./packages/design-system/elastic-reveal.mjs";
import {bindDockGrip,createDockGeometry,dockPreviewHeight} from "./packages/design-system/dock.mjs";
import {semanticIcon,decorateAction} from "./packages/design-system/symbols.mjs";
import {appearancePreferences,createBrandReveal} from "./packages/design-system/appearance.mjs";
import {createCaptureAudit} from "./packages/design-system/capture-audit.mjs";
import {createMosaic} from "./packages/design-system/privacy.mjs";
import {rhythm,drawCelestial} from "./packages/design-system/rhythm.mjs";
import {glide,reveal,cancelMotion,motionControl,motionEnter,cancelEnter,choreographRoute,morphSurface,bindSurfaceDrag,animateVisual,captureContinuity,createContinuity,createReturnTrail} from "./packages/design-system/flow.mjs";
import {createSense,createWebTone,experiencePreferences} from "./packages/design-system/sense.mjs";
import {createRewind,createGrace,ACTIONS} from "./packages/design-system/rewind.mjs";
import {createContext} from "./packages/omnisurface/context.mjs";
import {discover,propose,executeReviewed} from "./packages/omnisurface/engine.mjs";
import {createModel,WORKSPACES} from "./model.mjs";
const $=id=>document.getElementById(id);
const attention=createAttention();
const sheilta=createSheiltaPreview(),communication=createCommunication();let disposeSheilta=null,disposeFluidAgenda=null,disposeInlineCards=[],disposeFinance=null,disposeActionReview=null;let sheiltaHandoff=null;
const scheduleSplits=new Map(),scheduleAdjustments=new Map();let disposeScheduleSplit=null,disposeScheduleAdjustment=null;
const worktime=createWorktime();let disposeWorktime=null,worktimePreferred=null;
const demoActor="10000000-0000-0000-0000-000000000003";
const model=createModel(),financeWorkspace=createFinanceWorkspace(),ctx=createContext({actor:demoActor,session:"10000000-0000-0000-0000-000000000004",workspace:WORKSPACES.personal});
let key="personal",page="today",matterId=null,comparisonId=null,dark=matchMedia('(prefers-color-scheme:dark)').matches,busy=false,omniOpen=false,themeChoice="system",appearance=appearancePreferences(),previewReveal=null;
const continuity=createContinuity(document),returnTrail=createReturnTrail();
const currentRoute=()=>({scope:key,page,matter:matterId,comparison:comparisonId});
function returnFromWorktime(){const previous=returnTrail.parent(currentRoute());if(previous)openPage(previous.page,previous.matter,previous.comparison);else openPage("time");}
const navs=[["today","היום"],["inbox","נכנס"],["matters","תיקים"],["docs","מסמכים"],["tasks","משימות"],["people","אנשים"],["time","זמן"],["finance","כספים"],["tools","כלים"]];
let currentRhythm=rhythm();
const preferenceStorage=(()=>{try{return localStorage;}catch{return null;}})();
const scopedPreferences=createPreferenceScopes({storage:preferenceStorage,actor:demoActor,deviceId:browserDeviceId(preferenceStorage)});
let preferenceScope="device";
try{if(!localStorage.getItem("palma-preferences-v2:"+encodeURIComponent(demoActor))){
 for(const [group,oldKey,json] of [["navigation","palma-navigation-v1",true],["experience","palma-experience-v1",true],["appearance","palma-appearance-v1",true],["theme","palma-theme",false],["rail","palma-desktop-rail-v1",false]]){
  const old=localStorage.getItem(oldKey);if(old!==null){if(scopedPreferences.save(group,json?JSON.parse(old):old,"device"))localStorage.removeItem(oldKey);}
 }
}}catch{}
let navigation=scopedPreferences.read("navigation");
function saveNavigation(next){navigation=navigationPreferences(next);scopedPreferences.save("navigation",navigation,preferenceScope);renderNav("mobile-nav",navigation.mobile,{animate:false});}
function el(t,text,cls){const e=document.createElement(t);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function btn(text,fn,cls){const e=el("button",text,cls);if(cls==="primary")e.classList.add("palma-optical-accent");e.type="button";e.addEventListener("click",fn);return e;}
function icon(name){return semanticIcon(document,name);}
function say(t){$("status").textContent=t;}
function outcomeText(text,outcome){
 const p=el("p",undefined,"palma-result");p.dataset.outcome=outcome;
 if(outcome!=="neutral"){
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");svg.setAttribute("class","palma-result-icon");
  const path=document.createElementNS(svg.namespaceURI,"path");path.setAttribute("d",outcome==="success"?"M5 12l5 5L19 7":outcome==="error"?"M12 5v9m0 4h.01":"M12 7v5l3 2 M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20");svg.append(path);p.append(svg);
 }
 p.append(el("span",text));return p;
}
let prefs=scopedPreferences.read("experience");
const tone=createWebTone(),sense=createSense({play:tone.play,stopSound:tone.stop}),rewind=createRewind({apply:(scope,id,done)=>model.setTaskDone(scope,id,done)});
function configure(persist=true){sense.configure(prefs);if(persist)scopedPreferences.save("experience",prefs,preferenceScope);}
configure(false);
let toastTimer=null,countdown=null;
const grace=createGrace({onChange:()=>{if(!grace.active())clearRecovery();updateRewind();}});
function clearRecovery(){clearTimeout(toastTimer);clearInterval(countdown);const root=$("recovery"),focused=root.contains(document.activeElement);cancelEnter(root);root.hidden=true;root.replaceChildren();if(focused){const retry=!dockMounted&&omniOpen&&safe()?$("review").querySelector("button.primary:not(:disabled)"):null;(retry??$("main")).focus({preventScroll:true});}}
function cancelPending({announce=false}={}){if(grace.cancel()&&announce){say("הפעולה הממתינה בוטלה בדמו");sense.emit("cancel",{userInitiated:true,confirmed:true});}clearRecovery();}
function showRecovery(text,actions,{pending=false,success=false}={}){
 clearRecovery();const root=$("recovery");if(!safe())return;
 const message=outcomeText(text,pending?"pending":success?"success":"neutral");root.append(message);for(const [label,fn] of actions)root.append(btn(label,fn,"quiet"));root.hidden=false;motionEnter(root,"notice");
 if(!pending){const hide=()=>{if(root.contains(document.activeElement)||root.matches(":hover"))toastTimer=setTimeout(hide,1000);else clearRecovery();};toastTimer=setTimeout(hide,8000);}
}
function recover(direction){if(!safe()||busy||grace.active())return;if(!rewind.change(key,direction)){say("אין פעולה זמינה או שהמצב השתנה");showRecovery("לא ניתן לבטל או לבצע מחדש. המצב השתנה.",[],{});updateRewind();return;}const msg=direction==="undo"?"השלמת המשימה בוטלה בדמו":"המשימה הושלמה מחדש בדמו";const refocus=$("content").contains(document.activeElement);render();if(refocus)$("main").focus();say(msg);sense.emit(direction==="undo"?"rewind":"replay",{userInitiated:true,confirmed:true});updateRewind();}
function showPending(){showRecovery("המשימה ממתינה לביצוע בדמו",[["ביטול",()=>cancelPending({announce:true})],["בצע עכשיו",()=>grace.execute()]],{pending:true});const root=$("recovery"),time=el("p","");time.setAttribute("aria-live","off");root.append(time);const update=()=>{const remaining=grace.remaining();time.textContent=remaining===null?"ממתינה לאישור מפורש": "ביצוע בעוד "+Math.ceil(remaining/1000)+" שניות";};update();countdown=setInterval(update,250);say("פעולה ממתינה. אפשר לבטל או לבצע עכשיו.");}
function feedback(){sense.emit("selection",{userInitiated:true});}
function setProtection(action){
 continuity.cancel();returnTrail.clear();sheiltaHandoff=null;
 captureNotice=null;captureAudit.enable(key,"protection_changed");
 hideBrand();previewReveal?.hide();cancelPending();sense.stop();cancelMotion($("content"));cancelMotion($("omni"));
 const state=ctx.snapshot();
 if(action==="lock"){if(state.locked)ctx.unlockDemo();else ctx.lock();}
 else if(action==="privacy"&&!state.locked)ctx.setMode(state.mode==="normal"?"public":"normal");
 else return;
 openPage("today");feedback();if(!safe())say(ctx.snapshot().locked?"סביבת העבודה נעולה":"מצב פרטיות. מידע מוסתר.");
}
// Synthetic preview only. No screenshot detection, prevention or server audit in web demo.
const captureAudit=createCaptureAudit();
let captureNotice=null;
let captureDialog=null;
function closeCaptureDialog(){if(captureDialog){cancelEnter(captureDialog);captureDialog.close();captureDialog.remove();captureDialog=null;}}
function captureModal(title,fill){
 closeCaptureDialog();const d=el("dialog",undefined,"panel");captureDialog=d;d.setAttribute("aria-label",title);
 d.append(el("h2",title));fill(d);d.addEventListener("close",()=>{cancelEnter(d);if(captureDialog===d){d.remove();captureDialog=null;}});document.body.append(d);d.showModal();motionEnter(d,"surface");
}
function captureSettings(panel){
 if(!safe())return;
 const on=captureAudit.enabled(key);
 panel.id="capture-protection-settings";panel.append(el("h3","הגנת צילומי מסך"),el("p","הדגמה בלבד: הדפדפן אינו יכול לחסום או לזהות באופן אמין צילום מסך. באפליקציה מקורית ההגדרה תחול רק על תוכן המותר לפי מדיניות המשרד.","muted"));
 const control=btn(on?"כיבוי הגנת צילומי מסך (דמו)":"הפעלת הגנת צילומי מסך (דמו)",()=>{
  if(!safe())return;
  if(!captureAudit.enabled(key)){captureAudit.enable(key);render();return;}
  const scope=key,ticket=captureAudit.beginDisable(scope);
  captureModal("כיבוי הגנת צילומי מסך — 1 מתוך 2",d=>{
   d.append(el("p","צילומים עשויים להישמר מחוץ לפאלמה. אין אפשרות להחזיר עותקים שכבר נוצרו. בהדגמה ההגנה תכובה במרחב זה ל־15 דקות לכל היותר."),
    btn("המשך",()=>{if(!safe()||!captureAudit.acknowledge(ticket)){closeCaptureDialog();return;}
     captureModal("אישור סופי — 2 מתוך 2",second=>{
      const label=el("label"),check=el("input");check.type="checkbox";label.append(check,el("span","הבנתי שהמידע עשוי להיחשף ושאירועים מזוהים יתועדו."));
      const confirm=btn("כבה הגנה בהדגמה",()=>{if(safe()&&key===scope&&check.checked&&captureAudit.disable(ticket,scope)){closeCaptureDialog();render();}else closeCaptureDialog();},"primary");confirm.disabled=true;check.addEventListener("change",()=>confirm.disabled=!check.checked);
      second.append(label,confirm,btn("ביטול",closeCaptureDialog,"quiet"));
     });
    },"primary"),btn("ביטול",closeCaptureDialog,"quiet"));
  });
 },"quiet");panel.append(control);
}
function captureMatterActions(panel,m,data){
 const scope=key,id=m.id,context=()=>safe()&&key===scope&&page==="matter"&&matterId===id;
 function exportMatter(){
  if(!context())return;const snapshot=model.read(scope),current=snapshot.matters.find(x=>x.id===id);if(!current)return;
  captureModal("ייצוא תקציר התיק (דמו)",d=>{
   d.append(el("p","ייצוא JSON מובנה: פרטי תיק, כותרות מסמכים ומשימות. לא צילום מסך ולא קובצי מקור."),
    btn("הפקת קובץ",()=>{
     if(!context()){closeCaptureDialog();return;}
     const latest=model.read(scope),matter=latest.matters.find(x=>x.id===id);if(!matter){closeCaptureDialog();return;}
     const receipt=captureAudit.record(scope,id,"export.generated");
     const payload={schema:"palma.matter-summary.demo.v1",synthetic:true,receipt:receipt.id,generated_at:receipt.at,
      matter:{id:matter.id,title:matter.title,number:matter.number,type:matter.type,status:matter.status},
      documents:latest.documents.filter(x=>x.matter===id).map(x=>({id:x.id,title:x.title,version:x.version})),
      tasks:latest.tasks.filter(x=>x.matter===id).map(x=>({id:x.id,title:x.title,done:x.done}))};
     const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}));const a=el("a");a.href=url;a.download="palma-demo-"+receipt.id+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
     closeCaptureDialog();render();say("נוצר קובץ דמה; אין אישור שהקובץ נשמר.");
    },"primary"),btn("ביטול",closeCaptureDialog,"quiet"));
  });
 }
 const notice=el("div",undefined,"capture-notice");notice.hidden=true;notice.setAttribute("role","region");notice.setAttribute("aria-label","פעולות לאחר דיווח צילום");
 panel.append(btn("ייצוא תקציר תיק",exportMatter,"quiet"),btn("הדמיית דיווח צילום מסך",()=>{
  if(!context())return;const enabled=captureAudit.enabled(scope);
  captureAudit.record(scope,id,enabled?"capture.simulated_blocked":"capture.simulated_observed");
  captureNotice={scope,id};renderLog();showNotice();
 },"quiet"),notice);
 function showNotice(){
  if(!context()||captureNotice?.scope!==scope||captureNotice?.id!==id)return;
  if(attentionRoute({kind:"capture.reported",workspace:scope},{workspace:scope,authorized:context(),inContext:true}).channel!=="inline")return;
  notice.replaceChildren(el("h3","ייצוא תקציר תיק"),el("p","דיווח צילום מדומה בלבד.","muted"),btn("ייצוא תקציר תיק",exportMatter,"primary"));
  if(captureAudit.enabled(scope))notice.append(btn("הגדרות הגנת צילומי מסך",()=>{
   if(!context())return;captureNotice=null;openPage("settings");
   const target=$("capture-protection-settings");if(target){target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:"nearest"});}
  },"quiet"));
  notice.append(btn("סגירת הודעה",()=>{captureNotice=null;notice.hidden=true;notice.replaceChildren();},"quiet"));notice.hidden=false;
 }

 const log=section(panel,"ביקורת מקצועית · דמו");
 function renderLog(){
  log.replaceChildren();const entries=captureAudit.list(scope,id);
  for(const e of entries)log.append(el("p",({"capture.simulated_blocked":"הדמיית ניסיון צילום שנחסם","capture.simulated_observed":"הדמיית צילום מדווח","export.generated":"נוצר תקציר לייצוא (לא אישור שמירה)"})[e.kind]+" · "+new Date(e.at).toLocaleString("he-IL")));
  if(!entries.length)log.append(el("p","אין אירועי צילום או ייצוא בדמו.","muted"));
 }
 renderLog();showNotice();
}

function settings(root){
 heading(root,"הגדרות חוויה","העדפות משתמש ומכשיר בלבד.");const back=btn("חזרה לעבודה",()=>openPage("today"),"quiet");back.id="settings-back";root.append(back);
 const profile=section(root,"שמירת העדפות");const scopeLabel=el("label","שמירת השינויים עבור"),scopeSelect=el("select");scopeSelect.setAttribute("aria-label","שמירת השינויים עבור");for(const [v,t] of [["device","המכשיר הזה"],["account","ברירת המחדל של המשתמש"]]){const o=el("option",t);o.value=v;scopeSelect.append(o);}scopeSelect.value=preferenceScope;scopeSelect.addEventListener("change",()=>{preferenceScope=scopeSelect.value;});scopeLabel.append(scopeSelect);profile.append(scopeLabel,el("p","ברירת מחדל למשתמש מחליפה את ההעדפות המקומיות בקבוצה זו. אין סנכרון בין מכשירים בדמו.","muted"));
 profile.append(btn("חזרה להעדפות המשתמש במכשיר זה",()=>{if(!safe())return;for(const group of ["navigation","experience","appearance","theme","rail"])scopedPreferences.resetDevice(group);navigation=scopedPreferences.read("navigation");prefs=scopedPreferences.read("experience");appearance=scopedPreferences.read("appearance");themeChoice=scopedPreferences.read("theme");railMode=scopedPreferences.read("rail");configure(false);applyTheme(false);applyAppearance(false);render();},"quiet"));
 const display=section(root,"תצוגה וממשק");display.classList.add("palma-settings","display-settings");
 const panel=section(root,"קול ומגע");panel.classList.add("palma-settings");
 function selectPref(label,values,value,change){const l=el("label",label),select=el("select");select.setAttribute("aria-label",label);for(const [v,t] of values){const o=el("option",t);o.value=v;select.append(o);}select.value=String(value);select.addEventListener("change",()=>{change(select.value);configure();});l.append(select);panel.append(l);}
 function check(label,name){const l=el("label"),c=el("input");c.type="checkbox";c.checked=prefs[name];c.addEventListener("change",()=>{prefs[name]=c.checked;configure();if(name==="sound"&&c.checked)tone.prime();});l.append(motionControl(c,name==="haptics"||name==="sound"?"switch":"checkbox"),el("span",label));panel.append(l);}
 const themeLabel=el("label",undefined,"display-row"),themeSelect=el("select");themeLabel.append(el("span","ערכת נושא"));themeSelect.setAttribute("aria-label","ערכת נושא");for(const [v,t] of [["system","אוטומטי"],["light","יום"],["dark","לילה"]]){const o=el("option",t);o.value=v;themeSelect.append(o);}themeSelect.value=themeChoice;themeSelect.addEventListener("change",()=>{themeChoice=themeSelect.value;applyTheme();});themeLabel.append(themeSelect);display.append(themeLabel);
 function appearanceToggle(label,name){const l=el("label",undefined,"display-row"),c=el("input");c.type="checkbox";c.checked=appearance[name];l.append(el("span",label),motionControl(c,"switch"));c.addEventListener("change",()=>{appearance[name]=c.checked;applyAppearance();if(name==="dynamicLogo"||name==="motion"){hideBrand();previewReveal?.hide();workspaceReveal.stop({reset:true});clearChooserReveals();}});display.append(l);}
 appearanceToggle("מראה וחומר","material");
 appearanceToggle("לוגו דינמי","dynamicLogo");
 const previewRow=el("div",undefined,"display-preview"),preview=btn("",()=>previewReveal?.show({animate:appearance.dynamicLogo}),"palma-brand-preview palma-optical-float");preview.setAttribute("aria-label","הדגמת הלוגו");const previewMark=el("span",undefined,"brand-preview-mark"),previewName=el("span",undefined,"palma-wordmark");previewMark.setAttribute("aria-hidden","true");previewName.setAttribute("aria-hidden","true");previewName.hidden=true;preview.append(previewMark,previewName);previewReveal=createBrandReveal(previewName,{reduced:reduceMotion});previewRow.append(el("p","לחיצה להצגת הלוגוטייפ","muted"),preview);display.append(previewRow);
 appearanceToggle("תנועה עדינה","motion");
 const navigationPanel=section(root,"התאמה אישית של ניווט");navigationPanel.classList.add("palma-settings","palma-navigation-settings");
 const editor=el("div");navigationPanel.append(el("p","העדפות הניווט נשמרות מקומית לפי משתמש ומכשיר.","muted"),editor);
 function drawNavigationEditor(focusKey=null){
  editor.replaceChildren(el("h3","סרגל תחתון"));
  navigation.mobile.forEach((id,index)=>{
   const l=el("label","מיקום "+(index+1)),select=el("select");select.dataset.navigationFocus="slot-"+index;select.setAttribute("aria-label","מיקום "+(index+1)+" בסרגל");
   for(const choice of NAV_CHOICES){const option=el("option",NAV_LABELS[choice]);option.value=choice;if(id==="tools"&&!navigation.mobile.includes(choice))option.disabled=true;select.append(option);}
   select.value=id;select.addEventListener("change",()=>{if(!safe())return;saveNavigation(replaceMobileSlot(navigation,index,select.value));drawNavigationEditor("slot-"+index);});l.append(select);editor.append(l);
  });
  for(const [group,title] of [["shortcuts","קיצורים"],["tools","כלים"]]){
   editor.append(el("h3",title));const list=el("ol",undefined,"palma-navigation-order");
   navigation[group].forEach((id,index)=>{
    const item=el("li"),name=el("span",NAV_LABELS[id]);const actions=el("div",undefined,"palma-navigation-order-actions");
    for(const [delta,label] of [[-1,"הקדמה"],[1,"איחור"]]){
     const focusId=group+"-"+id+"-"+delta;
     const b=btn(label,()=>{if(!safe())return;saveNavigation(moveNavigationItem(navigation,group,id,delta));drawNavigationEditor(focusId);},"quiet");b.dataset.navigationFocus=focusId;b.setAttribute("aria-label",label+" של "+NAV_LABELS[id]+" ברשימת "+title);b.disabled=index+delta<0||index+delta>=navigation[group].length;actions.append(b);
    }item.append(name,actions);list.append(item);
   });editor.append(list);
  }
  const reset=btn("שחזור סדר ברירת המחדל",()=>{if(!safe())return;saveNavigation(navigationPreferences());drawNavigationEditor("reset");},"quiet");reset.dataset.navigationFocus="reset";editor.append(reset);
  if(focusKey){const target=[...editor.querySelectorAll("[data-navigation-focus]")].find(n=>n.dataset.navigationFocus===focusKey&&!n.disabled);(target??reset).focus({preventScroll:true});}
 }
 drawNavigationEditor();
 const protection=section(root,"פרטיות ואבטחה");protection.classList.add("palma-settings");
 const state=ctx.snapshot(),actions=el("div",undefined,"privacy-actions");
 const privacy=btn(state.mode==="normal"?"הסתרת מידע":"סיום מצב פרטיות",()=>setProtection("privacy"),"quiet");privacy.id="privacy";privacy.disabled=state.locked;
 const lock=btn(state.locked?"פתיחה בהדגמה":"נעילת סביבת עבודה",()=>setProtection("lock"),"quiet");lock.id="lock";actions.append(privacy,lock);protection.append(actions,el("p","פרטיות מסתירה את התוכן; נעילה מיועדת למנוע גישה עד לאימות. בדמו שני המצבים מדומים בלבד.","muted"));
 captureSettings(protection);
 check("משוב הפטי","haptics");
 check("צלילי ממשק","sound");
 panel.append(el("p","בדפדפן לא ניתן לזהות מצב שקט או לשלוט בעוצמת הרטט באופן אמין. באפליקציה מקורית יכובדו הגדרות המכשיר כאשר הן נתמכות.","muted"));
 const note=el("p",typeof navigator.vibrate==="function"?"רטט ניסיוני, לפי תמיכת המכשיר.":"אין תמיכה מזוהה ברטט בדפדפן זה.","muted");panel.append(note);
 const samples=el("div",undefined,"row-item");for(const ev of ["selection","snap","success","rewind","error"])samples.append(btn(ev,()=>{if(prefs.sound)tone.prime();sense.emit(ev,{userInitiated:true,confirmed:true});say("נשלחה בקשת משוב לדוגמה, אם נתמך");}));panel.append(samples);
 check("השהיית השלמת משימה בדמו (כבויה כברירת מחדל)","grace");
 selectPref("חלון ביטול",[3,5,10,20,30,60].map(n=>[String(n),n+" שניות"]),prefs.seconds,v=>prefs.seconds=Number(v));
 check("המתנה לאישור מפורש, ללא ספירה לאחור","manual");
 panel.append(el("p","ההשהיה מקומית. מעבר מסך או מרחב, נעילה או הסתרת הדף מבטלים פעולה ממתינה. ביטול פעולה נשאר זמין בהיסטוריה.","muted"));
}
function history(root){
 heading(root,"היסטוריית פעולות","פעולות דמה בלבד, לא יומן ביקורת של שרת.");
 const state=rewind.state(key),p=section(root,"ביטול וביצוע מחדש");
 const u=btn("ביטול פעולה אחרונה",()=>recover("undo")),d=btn("ביצוע מחדש",()=>recover("redo"));u.disabled=!state.undo;d.disabled=!state.redo;p.append(u,d);
 const log=section(root,"פעילות");for(const t of model.read(key).events.slice(0,30))log.append(el("p",t));
 const policy=section(root,"שינויים בהגנת צילום · דמו");for(const e of captureAudit.policyHistory(key))policy.append(el("p",(e.kind==="policy.disabled"?"ההגנה כובתה":"ההגנה הופעלה מחדש")+" · "+new Date(e.at).toLocaleString("he-IL")));
}

function focusSheiltaQuestion(){const field=$("content").querySelector("#sheilta-question");if(page!=="sheilta"||!safe()||!field)return false;field.focus();return true;}
function syncCommandPresentation(){
 const contextual=page==="sheilta"&&safe()&&!omniOpen,control=$("omni-toggle");
 document.documentElement.dataset.commandMode=contextual?"conversation":"search";
 const symbol=contextual?"sheilta":"search",current=control.querySelector("svg");
 if(current?.dataset.symbol!==symbol)current?.replaceWith(icon(symbol));
 control.setAttribute("aria-label",contextual?"שאלה לשאילתא":"חיפוש ופעולות בשאילתא");
 control.querySelector("span").textContent=contextual?"שאלה לשאילתא":"שאילתא · חיפוש ופעולות";
 control.setAttribute("aria-controls",contextual?"sheilta-question":"omni");
 if(contextual)control.removeAttribute("aria-expanded");else control.setAttribute("aria-expanded",String(omniOpen));
}
function openGlobalCommands(){if(!safe()||document.querySelector("dialog[open]"))return;setOmni(true);$("query").focus();}
function setOmni(open){if(open){cancelDockDrag();closeShelf();}const panel=$("omni"),wasOpen=omniOpen;applyAttentionProfile(panel,"inspect");omniOpen=Boolean(open)&&safe();if(!omniOpen){cancelMotion(panel);cancelEnter(panel);cancelEnter($("review"));}panel.hidden=!omniOpen;if(omniOpen&&!wasOpen){panel.scrollTop=0;$("dock-focus").scrollTop=0;}$("query").disabled=!safe();$("omni-toggle").disabled=!safe();syncCommandPresentation();syncDock();if(omniOpen&&!wasOpen)motionEnter(panel,"context");}
// Explicit route navigation starts at the top; ordinary in-page rerenders retain position.
function savePreviewRoute(){try{if(!safe())sessionStorage.removeItem("palma-preview-route-v1");else sessionStorage.setItem("palma-preview-route-v1",JSON.stringify({key,page,matter:["matter","sheilta"].includes(page)?matterId:null}));}catch{}}
function restorePreviewRoute(){try{const r=JSON.parse(sessionStorage.getItem("palma-preview-route-v1")??"null");if(!r||!Object.hasOwn(WORKSPACES,r.key)||![...navs.map(x=>x[0]),"matter","comparison","worktime","history","help","create","settings","sheilta"].includes(r.page))return;key=r.key;ctx.switchWorkspace(WORKSPACES[key]);page=r.page==="comparison"?"docs":r.page;matterId=null;if(["matter","sheilta"].includes(page)&&r.matter!==null){if(model.read(key).matters.some(x=>x.id===r.matter))matterId=r.matter;else page="matters";}else if(page==="matter")page="matters";}catch{}}
function openPage(p,m=null,c=null,{origin=null,target=".palma-page-heading",kind="unfold",returnKey=null,focusComposer=false}={}){
 captureNotice=null;closeCaptureDialog();captureAudit.cancelDisable();
 if(!safe()&&p!=="settings"&&p!=="today")return;
 const oldPage=page,changed=p!==page||m!==matterId||c!==comparisonId;
 const restore=safe()?returnTrail.navigate(currentRoute(),{scope:key,page:p,matter:m,comparison:c},returnKey?{key:returnKey,scroll:window.scrollY}:null):null;
 const fromGeometry=safe()?captureContinuity(origin??(restore?$("content").querySelector(".palma-page-heading"):null)):null;
 continuity.cancel();cancelPending();cancelMotion($("content"));closeShelf();page=p;matterId=m;comparisonId=c;ctx.invalidate();omniOpen=false;savePreviewRoute();
 render();
 $("main").focus({preventScroll:true});
 window.scrollTo({top:restore?.scroll??0,left:0,behavior:"instant"});
 const content=$("content");
 let destination=content.querySelector(target);
 if(restore&&safe()){
  const row=[...content.querySelectorAll("[data-continuity-key]")].find(e=>e.dataset.continuityKey===restore.key);
  if(row){destination=row;const control=row.matches("button:not(:disabled)")?row:row.querySelector("[data-continuity-focus]:not(:disabled)")??row.querySelector("button:not(:disabled)");control?.focus({preventScroll:true});row.scrollIntoView({block:"nearest",behavior:"instant"});if(control?.classList.contains("palma-row-action"))destination=control;}
 }
 if(focusComposer&&safe()&&destination){destination.scrollIntoView({block:"nearest",behavior:"instant"});destination.querySelector("textarea")?.focus({preventScroll:true});}
 if(changed&&safe()){
  const moved=continuity.play(fromGeometry,destination,restore?"settle":kind);
  const order=navs.map(([id])=>id),from=order.indexOf(oldPage),to=order.indexOf(p);
  choreographRoute(content,{anchor:moved?destination:null,direction:from>=0&&to>=0?Math.sign(to-from)||1:p==="matters"||p==="docs"||p==="today"?-1:1});
 }
}
function enterMatter(matter,origin,returnKey=null){
 if(!safe())return;
 openPage("matter",matter,null,{origin,returnKey,kind:"unfold"});
}
function section(root,title,action,summary,kind="surface"){return pageSection(root,title,{action,summary,kind});}
function row(parent,title,sub,action,avatar,semantic,{titleRole=null}={}){let r=el("div",undefined,"row-item"),body=el("div",undefined,"row-main");if(avatar)r.append(el("div",avatar,"avatar"));body.append(titleRole?semanticLabel(document,titleRole,title,{tag:"h3"}):el("h3",title));if(sub)body.append(el("p",sub,"muted"));if(semantic)body.append(semanticLabel(document,semantic.role,semantic.label,{pill:true}));r.append(body);if(action)r.append(action);parent.append(r);}
const safe=()=>{let s=ctx.snapshot();return !s.locked&&s.mode==="normal";};
function heading(root,title,subtitle){return pageHeading(root,title,subtitle,{route:page});}
function selectOne(kind,id){if(grace.active()){say("יש לבטל או לסיים את הפעולה הממתינה תחילה");return false;}let s=ctx.snapshot();if(!ctx.setSelection([{id,kind,workspace:s.workspace}]))return false;return true;}
function choose(id){
 if(!safe()||busy||grace.active()||$("focus-review").open)return;const origin=document.activeElement;setOmni(true);let s=ctx.snapshot(),r=propose(id,s),out=$("review");out.replaceChildren();delete out.dataset.mode;
 if(r.type==="blocked"){out.append(el("p","הפעולה אינה זמינה."));return;}
 if(r.type==="select"){
  if(id==="document.compare"||id==="document.extraction"){if(page!=="docs")openPage("docs");setOmni(true);$("review").append(el("p",id==="document.compare"?"בחר שני מסמכים להשוואה.":"בחר גרסת מסמך אחת."));}
  else if(id==="task.complete"){openPage("tasks");setOmni(true);$("review").append(el("p","בחר משימה לסקירה."));}
  else if(id==="matter.open")openPage("matters");
  else out.append(el("p","שיתוף אמיתי אינו זמין בדמו."));
  return;
 }
 if(r.type==="review"){
  if(!ctx.setReview(r))return;
  const data=model.read(key),labels=s.selection.map(x=>[...data.documents,...data.tasks].find(d=>d.id===x.id)?.title??"פריט דמה");
  clearRecovery();out.dataset.mode="confirmation";const title=el("h3",id==="document.compare"?"סקירת השוואה":"אישור השלמת משימה");title.tabIndex=-1;out.append(title);
  labels.forEach((t,i)=>out.append(el("p",(id==="document.compare"?(i===0?"מקור: ":"גרסה חדשה: "):"")+t)));
  const ticket=ctx.ticket(),workspaceKey=key,taskId=r.params.p_resource;const perform=async(userInitiated=true)=>{
   if(busy||!ctx.accepts(ticket)||!ctx.snapshot().review)return;
   busy=true;confirm.disabled=true;confirm.setAttribute("aria-busy","true");$("focus-review-cancel").disabled=true;
   try{let result=await executeReviewed({id,context:ctx.snapshot(),review:ctx.snapshot().review,confirmed:true},(n,p)=>model.rpc(workspaceKey,n,p));
    if(!ctx.accepts(ticket))return;
    if(result.status!=="accepted")throw Error("not accepted");
    if(id==="task.complete"&&result.value!==true){closeFocusReview({invalidate:true});say("המשימה כבר הושלמה");return;}
    if(id==="task.complete")rewind.record(workspaceKey,taskId);
    openPage(id==="document.compare"?"comparison":"tasks",null,id==="document.compare"?result.value:null,id==="document.compare"?{origin:confirm,returnKey:result.value}:{});say("הפעולה בוצעה בסביבת ההתנסות");sense.emit("success",{userInitiated,confirmed:true});
    if(id==="task.complete")say("המשימה הושלמה. אפשר לבטל באמצעות החץ בכותרת או בהיסטוריה.");
   }catch{if(ctx.accepts(ticket)){if(out.isConnected&&!out.closest("[hidden]")){const error=outcomeText("הפעולה לא הושלמה.","error");error.setAttribute("role","alert");out.append(error);}say("הפעולה לא הושלמה. ניתן לנסות שוב.");}}
   finally{busy=false;confirm.disabled=false;confirm.removeAttribute("aria-busy");$("focus-review-cancel").disabled=false;updateRewind();}
  };const confirm=btn("אישור וביצוע",()=>{if(grace.active()||busy||!ctx.accepts(ticket))return;if(id==="task.complete"&&ACTIONS[id].grace&&prefs.grace){if(grace.start({ms:prefs.manual?null:prefs.seconds*1000,guard:()=>safe()&&!document.hidden&&key===workspaceKey&&ctx.accepts(ticket),run:()=>perform(false)})){sense.emit("commit",{userInitiated:true});closeFocusReview({invalidate:false});showPending();}return;}perform();},"primary");
  out.append(confirm);if(dockMounted){openFocusReview(title,origin);return;}const panel=$("omni");panel.scrollTop=0;const bounds=panel.getBoundingClientRect();if(bounds.top<0||bounds.top>=innerHeight)panel.scrollIntoView({block:"start",behavior:"instant"});title.focus({preventScroll:true});panel.scrollTop=0;$("dock-focus").scrollTop=0;motionEnter(out,"menu");return;
 }
 if(r.type==="step-up-route"){out.append(el("h3","שיתוף מאומת"),el("p","שיתוף חיצוני מצריך אימות מוגבר בצד השרת. לא מתבצע בדמו."));return;}
 const map={"office.today":"today","matter.list":"matters","matter.create":"create","document.list":"docs","document.capture":"inbox","task.list":"tasks","time.open":"time","tools.open":"tools","help.open":"help"};
 if(id==="workspace.switch"){openWorkspaceChooser();return;}
 if(id==="matter.open"){enterMatter(s.selection[0]?.id,origin);return;}
 if(id==="document.extraction"){const d=model.read(key).documents.find(x=>x.id===s.selection[0]?.id);if(d){out.append(el("h3","טקסט סינתטי"),...d.clauses.map(c=>el("p",c[2])));}return;}
 if(map[id])openPage(map[id]);
}
// Desktop command results remain native buttons, with real focus rather than simulated selection.
function desktopResultKeys(e){
 if(dockMounted||!omniOpen||!safe()||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
 const input=$("query"),buttons=[...$("suggestions").querySelectorAll("button:not(:disabled)")].filter(b=>b.getClientRects().length),index=buttons.indexOf(e.target);
 if(e.target!==input&&index<0)return;
 if(e.key!=="ArrowDown"&&e.key!=="ArrowUp")return;
 if(!buttons.length)return;
 e.preventDefault();
 if(index===0&&e.key==="ArrowUp"){input.focus({preventScroll:true});return;}
 const next=index<0?(e.key==="ArrowDown"?0:buttons.length-1):Math.min(buttons.length-1,index+(e.key==="ArrowDown"?1:-1));
 buttons[next].focus({preventScroll:true});buttons[next].scrollIntoView({block:"nearest",inline:"nearest"});
}
function dismissDesktopOmni(){
 if(dockMounted||!omniOpen||busy||grace.active())return;
 // Dismiss only the unconfirmed review; never cancel an already approved Grace action.
 if(safe()&&!grace.active()&&ctx.snapshot().review)ctx.setQuery(ctx.snapshot().query);
 const out=$("review");out.replaceChildren();delete out.dataset.mode;setOmni(false);
}
// Magic Box is the compact command surface of Sheilta, not a second chat store.
function openSheiltaFromMagic(){
 if(!safe()||busy||grace.active()||$("focus-review").open)return;
 const m=["matter","sheilta"].includes(page)?matterId:null;
 const text=$("query").value.trim();
 if(page==="sheilta"){
  const composer=$("content").querySelector(".palma-chat-composer"),field=composer?.querySelector("textarea");
  if(field){if(field.value.trim()&&text&&field.value.trim()!==text){const message="כבר קיימת טיוטה בשאילתא. השאלה החדשה נשארה במג׳יק בוקס.";const note=outcomeText(message,"neutral");note.setAttribute("role","status");$("review").replaceChildren(note);say(message);return;}
   const from=captureContinuity($("query"));if(text&&!field.value.trim()){field.value=text;field.dispatchEvent(new Event("input",{bubbles:true}));}ctx.setQuery("");$("query").value="";$("review").replaceChildren();setOmni(false);composer.scrollIntoView({block:"nearest",behavior:"instant"});field.focus({preventScroll:true});continuity.play(from,composer,"bloom");return;}
 }
 sheiltaHandoff={scope:key,matter:m,text};
 openPage("sheilta",m,null,{origin:$("query"),target:".palma-chat-composer",kind:"bloom",focusComposer:true,returnKey:page==="matter"?"matter-sheilta":null});
}
$("omni-sheilta").addEventListener("click",openSheiltaFromMagic);
function renderSuggestions(){
 const s=ctx.snapshot(),root=$("suggestions");root.replaceChildren();
 $("omni-sheilta").disabled=!safe();if(!safe())return;let hits=discover(s.query,s);
 for(const c of hits){let b=btn(c.label,()=>choose(c.id));b.append(el("small",c.selectionReady?"זמין בהקשר הנוכחי":"פעולה"));root.append(b);}
 if(!hits.length)root.append(el("p","לא נמצאה פעולה. נסה ״השווה״ או ״סרוק״.","muted"));say(hits.length+" פעולות מתאימות");
}
function selectionChanged(id,input){if(grace.active())cancelPending();
 let s=ctx.snapshot(),sel=s.selection.filter(x=>x.kind==="version"&&x.id!==id);if(input.checked)sel.push({kind:"version",id,workspace:s.workspace});
 if(!ctx.setSelection(sel)){input.checked=false;say("ניתן לבחור עד שני מסמכים");return;}
 $("review").replaceChildren();renderSuggestions();
 let b=$("compare-selected");if(b)b.disabled=sel.length!==2;updateDocumentSelection();
}
function updateDocumentSelection(){const status=$("document-selection-status");if(!status)return;const selected=ctx.snapshot().selection.filter(x=>x.kind==="version");status.textContent=selected.length===0?"בחר גרסת מקור ולאחריה גרסה להשוואה":selected.length===1?"גרסת המקור נבחרה · בחר גרסה להשוואה":"נבחרו שתי גרסאות · מוכן לסקירה";for(const row of $("content").querySelectorAll("[data-version-id]")){const index=selected.findIndex(x=>x.id===row.dataset.versionId);row.dataset.selection=index===0?"source":index===1?"target":"none";let badge=row.querySelector(".palma-selection-order");if(index>=0){if(!badge){badge=el("small",undefined,"palma-selection-order");row.querySelector(".doc-choice").append(badge);}badge.textContent=index===0?"מקור":"להשוואה";}else badge?.remove();}}
function docsList(root,items){
 const p=section(root,"גרסאות מסמכים",null,items.length+" גרסאות","list");p.classList.add("palma-document-list");if(!items.length)emptyWorkList(p,"אין גרסאות מסמכים בהקשר הנוכחי.");
 for(const d of items){let r=el("div",undefined,"row-item palma-select-row"),label=el("label",undefined,"doc-choice"),input=el("input");input.type="checkbox";input.checked=ctx.snapshot().selection.some(x=>x.id===d.id);input.addEventListener("change",()=>selectionChanged(d.id,input));label.append(motionControl(input,"checkbox"),el("span",d.title));r.dataset.versionId=d.id;r.append(label,semanticLabel(document,"document","V"+d.version,{pill:true}));p.append(r);}
 const compare=btn("השווה את הנבחרים",()=>choose("document.compare"),"primary");compare.id="compare-selected";compare.disabled=ctx.snapshot().selection.length!==2;const footer=el("div",undefined,"palma-document-selection");const status=el("p",undefined,"muted");status.id="document-selection-status";status.setAttribute("role","status");footer.append(status,compare);p.append(footer);updateDocumentSelection();
}
// SSE-03: one presentation template for dense lists, one controller per list.
// Model data and action authorization remain owned by the route.
function inlineList(panel,allowed,family){
 panel.classList.add("palma-work-list","palma-inline-card-list");
 const group=createInlineCardGroup({allowed});disposeInlineCards.push(()=>group.destroy());
 return ({title,subtitle,action,avatar,semantic,facts,index,continuityKey,detailContent})=>{
  const host=el("article",undefined,"palma-inline-card palma-"+family+"-card");panel.append(host);if(continuityKey){host.dataset.continuityKey=continuityKey;if(action)action.dataset.continuityFocus="true";}
  const actions=el("div",undefined,"palma-inline-card-actions");
  const toggle=el("button","פרטים","quiet palma-disclosure-toggle");toggle.type="button";toggle.setAttribute("aria-label","פרטים · "+title);toggle.append(icon("chevron"));
  actions.append(toggle);
  if(family==="matter"&&action){
   const r=el("div",undefined,"row-item palma-navigation-row"),body=el("span",undefined,"row-main");
   const name=el("span",title,"palma-row-title"),meta=el("span",subtitle,"muted"),state=semantic?semanticLabel(document,semantic.role,semantic.label,{pill:true}):null;
   meta.id=family+"-row-meta-"+index;body.append(name,meta);
   if(state){state.id=family+"-row-state-"+index;body.append(state);}
   action.classList.add("palma-row-action");action.dataset.actionKind="navigation";
   action.setAttribute("aria-label","פתיחה: "+title);action.setAttribute("aria-describedby",[meta.id,state?.id].filter(Boolean).join(" "));
   const cue=el("span",undefined,"palma-row-open-cue");cue.append(icon("chevron"));
   action.replaceChildren(body,cue);r.append(action,actions);host.append(r);
  }else{
   if(action)actions.append(action);
   row(host,title,subtitle,actions,avatar,semantic);
  }
  const detail=el("div",undefined,"palma-card-disclosure");detail.id=family+"-card-detail-"+index;
  const clip=el("div",undefined,"palma-card-disclosure-clip"),inner=el("div",undefined,"palma-inline-card-facts"),list=el("dl");
  for(const [label,value] of facts){const fact=el("div");fact.append(el("dt",label),el("dd",value||"לא צוין"));list.append(fact);}
  inner.append(list);if(detailContent)detailContent(inner);clip.append(inner);detail.append(clip);host.append(detail);
  group.register({host,toggle,detail});
 };
}
function taskList(root,items){
 const scope=key,route=page,matter=matterId,allowed=()=>safe()&&key===scope&&page===route&&matterId===matter&&root.isConnected;
 const open=items.filter(t=>!t.done).length,p=section(root,page==="tasks"?"כל המשימות":"משימות",null,open+" פתוחות · "+(items.length-open)+" הושלמו","list");if(!items.length)emptyWorkList(p,"אין משימות בהקשר הנוכחי.");
 const add=inlineList(p,allowed,"task"),matters=model.read(scope).matters;
 for(const [index,t] of items.entries()){
  const m=matters.find(x=>x.id===t.matter);
  add({index,title:t.title,action:t.done?null:btn("סקירה והשלמה",()=>{if(allowed()&&selectOne("task",t.id)){renderSuggestions();choose("task.complete");}}),semantic:t.done?{role:"success",label:"הושלמה"}:{role:"review",label:"ממתינה"},facts:[["תיק משויך",m?.title??"אין תיק משויך"],["מספר תיק",m?.number??"—"]]});
 }
}
function matterList(root,items){
 const scope=key,allowed=()=>safe()&&key===scope&&page==="matters"&&root.isConnected;
 const p=section(root,"תיקים פעילים",btn("תיק חדש",()=>{if(allowed())openPage("create");},"quiet"),items.length+" תיקים במרחב","list");if(!items.length)emptyWorkList(p,"אין תיקים במרחב זה.");
 p.classList.add("palma-matter-list");const add=inlineList(p,allowed,"matter");
 for(const [index,m] of items.entries()){const action=btn("פתיחה",()=>{if(allowed())enterMatter(m.id,action,m.id);});add({index,continuityKey:m.id,title:m.title,subtitle:m.number+" · "+m.type,action,semantic:{role:m.status==="פעיל"||m.status==="בטיפול"?"info":"neutral",label:m.status},facts:[["איש קשר",m.person],["תחום",m.type],["מצב",m.status]]});}
}
function peopleList(root,data){
 const scope=key,allowed=()=>safe()&&key===scope&&page==="people"&&root.isConnected;
 const p=section(root,"אנשי קשר",btn("לקוח חדש",()=>{if(allowed())openPage("create",null,"new");},"quiet"),data.people.length+" אנשי קשר","list"),add=inlineList(p,allowed,"person");if(!data.people.length)emptyWorkList(p,"אין אנשי קשר במרחב זה.");
 for(const [index,a] of data.people.entries()){
  const matters=data.matters.filter(x=>a.matterIds.includes(x.id)),m=matters[0];
  const action=matters.length===1?btn("תיק קשור",()=>{if(allowed())enterMatter(m.id,action);}):null;
  add({index,title:a.name,subtitle:a.role,avatar:a.initial,action,facts:[["תפקיד",a.role],["תיקים משויכים",matters.length?matters.map(x=>x.title).join(" · "):"אין תיק משויך"],["מספרי תיקים",matters.map(x=>x.number).join(" · ")||"לא צוין"]],detailContent:inner=>{
   if(a.kind!=="client")return;
   const actions=el("div",undefined,"palma-practice-actions");actions.append(btn("תיק חדש ללקוח",()=>{if(allowed())openPage("create","new",a.id);},"quiet"),btn("שיוך תיק קיים",()=>{if(allowed())openPage("create",null,a.id);},"quiet"),btn("כספי הלקוח",()=>{if(allowed())openPage("finance",null,a.id);},"quiet"));inner.append(actions);
   if(matters.length){inner.append(el("h3","תיקים ומסמכים"));for(const linked of matters){
    const docs=data.documents.filter(d=>d.matter===linked.id),tasks=data.tasks.filter(t=>t.matter===linked.id&&!t.done);
    const open=btn("פתיחת תיק",()=>{if(allowed())enterMatter(linked.id,open);},"quiet");
    row(inner,linked.title,linked.number+" · "+docs.length+" גרסאות מסמכים · "+tasks.length+" משימות פתוחות",open);
    for(const d of docs.slice().sort((a,b)=>b.version-a.version).slice(0,3))inner.append(el("p",d.title+" · גרסה "+d.version,"muted"));
   }}
  }});
 }
}
// DX-03a: one matter, one work surface; context is an ephemeral disclosure.
function renderMatterWorkspace(root,data,m){
 const toolbar=el("div",undefined,"matter-toolbar");
 const layout=el("div",undefined,"matter-workspace"),work=el("div",undefined,"matter-work");
 const context=el("aside",undefined,"matter-context");applyAttentionProfile(context,"inspect");context.id="matter-context";context.hidden=true;context.setAttribute("aria-labelledby","matter-context-title");
 const scope=key;
 const docs=data.documents.filter(d=>d.matter===m.id),tasks=data.tasks.filter(t=>t.matter===m.id),people=data.people.filter(p=>p.matterIds.includes(m.id));
 const valid=()=>safe()&&key===scope&&page==="matter"&&matterId===m.id&&layout.isConnected;
 const toggle=btn("הקשר התיק",()=>{
  if(!valid())return;
  const opening=context.hidden,from=captureContinuity(opening?toggle:context);continuity.cancel();cancelMotion(context);
  if(!opening&&context.contains(document.activeElement))toggle.focus({preventScroll:true});
  context.replaceChildren();context.hidden=!opening;toggle.setAttribute("aria-expanded",String(opening));applySurface($("main"),"matter",{context:opening});
  if(!opening){continuity.play(from,toggle,"settle");return;}
  const title=el("h2","הקשר התיק");title.id="matter-context-title";context.append(title);
  const facts=el("dl",undefined,"matter-facts");
  for(const [label,value] of [["מספר תיק",m.number],["תחום",m.type],["מצב",m.status],["איש קשר",m.person],["גרסאות מסמכים",String(docs.length)],["משימות פתוחות",String(tasks.filter(t=>!t.done).length)]]){
   const fact=el("div");fact.append(el("dt",label),el("dd",value));facts.append(fact);
  }
  context.append(facts);
  if(people.length){context.append(el("h3","אנשי קשר בתיק"));for(const person of people)context.append(el("p",person.name+" · "+person.role,"muted"));}if(!continuity.play(from,context,"unfold"))motionEnter(context,"context");
 },"quiet");
 context.addEventListener("keydown",e=>{if(e.key==="Escape"&&!context.hidden&&valid()){e.stopPropagation();toggle.click();toggle.focus({preventScroll:true});}});
 toggle.id="matter-context-toggle";toggle.setAttribute("aria-controls",context.id);toggle.setAttribute("aria-expanded","false");
 const sheiltaAction=btn("שאילתא",()=>{if(valid())openPage("sheilta",m.id,null,{origin:sheiltaAction,returnKey:"matter-sheilta",target:".palma-chat-composer",kind:"bloom",focusComposer:true});},"quiet");sheiltaAction.dataset.continuityKey="matter-sheilta";toolbar.append(btn("כל התיקים",()=>openPage("matters"),"quiet"),toggle,sheiltaAction,btn("שיוך לקוח",()=>{if(valid())openPage("create",m.id,null);},"quiet"));
 heading(root,m.title,m.number+" · "+m.type+" · "+m.person);root.append(toolbar);
 const timeAction=btn("מדידת עבודה בתיק",()=>{if(!valid())return;worktimePreferred=m.id;openPage("worktime",null,null,{origin:timeAction,returnKey:"matter-time"});},"quiet");timeAction.dataset.continuityKey="matter-time";work.append(timeAction);
 docsList(work,docs);taskList(work,tasks);captureMatterActions(section(work,"צילום וייצוא"),m,data);
 const fp=section(work,"כספים");row(fp,"חיובים וחשבוניות","פעולות כספיות בהקשר התיק",btn("כספי התיק",()=>{if(valid())openPage("finance",m.id);},"quiet"));
 layout.append(work,context);root.append(layout);updateDocumentSelection();
}
function renderContent(){
 disposeScheduleSplit?.();disposeScheduleSplit=null;disposeScheduleAdjustment?.();disposeScheduleAdjustment=null;
 continuity.cancel();cancelMotion($("content"));
 disposeFluidAgenda?.();disposeFluidAgenda=null;
 for(const dispose of disposeInlineCards)dispose();disposeInlineCards=[];
 disposeFinance?.();disposeFinance=null;
 disposeActionReview?.();disposeActionReview=null;
 disposeWorktime?.();disposeWorktime=null;disposeSheilta?.();disposeSheilta=null;
 const root=$("content");applySurface($("main"),page,{protected:!safe()});root.replaceChildren();if(page==="settings"){settings(root);return;}if(!safe()){const locked=ctx.snapshot().locked,p=el("section",undefined,"panel protected-panel");p.append(icon(locked?"lock":"privacy"),el("h1",locked?"סביבת העבודה נעולה":"מצב פרטיות"),el("p",locked?"נדרש לפתוח את סביבת העבודה. בדמו אין אימות אמיתי.":"המידע מוסתר מהתצוגה. אפשר לחזור לעבודה בכל עת.","muted"));if(!locked){const scaffold=el("div",undefined,"privacy-scaffold");scaffold.setAttribute("aria-hidden","true");for(let i=0;i<3;i++){const row=el("div",undefined,"privacy-redacted-row");row.append(createMosaic(document),createMosaic(document));scaffold.append(row);}p.append(scaffold);}const resume=btn(locked?"פתיחה בהדגמה":"חזרה לעבודה",()=>setProtection(locked?"lock":"privacy"),"primary");resume.id="resume";p.append(resume);const preferences=btn("הגדרות חוויה",()=>openPage("settings"),"quiet");preferences.id="protected-settings";p.append(preferences);root.append(p);return;}
 const data=model.read(key);
 if(page==="sheilta"){const scope=key,m=matterId;if(m!==null&&!data.matters.some(x=>x.id===m)){openPage("matters");return;}const allowed=()=>safe()&&key===scope&&page==="sheilta"&&matterId===m;disposeSheilta=mountSheilta(root,{store:sheilta,scope,matter:m,data,allowed,exit:m?()=>openPage("matter",m):null,chat:host=>{const draft=sheiltaHandoff?.scope===scope&&sheiltaHandoff.matter===m?sheiltaHandoff.text:"";sheiltaHandoff=null;return mountChat(host,{mountComposer:mountFinanceComposer,store:communication,scope,matter:m,data,allowed,semanticLabel,draft,openCommands:openGlobalCommands,onArrival:node=>{if(allowed())motionEnter(node,"context");},openThread:next=>{if(allowed())openPage("sheilta",next);}});}});return;}
 if(page==="finance"){const scope=key,context=data.matters.find(m=>m.id===matterId),client=data.people.find(p=>p.id===comparisonId&&p.kind==="client");heading(root,"כספים",context?.title??client?.name);if(context||client)root.append(btn("כל הכספים",()=>openPage("finance"),"quiet"),btn(context?"חזרה לתיק":"חזרה לאנשים",()=>context?openPage("matter",context.id):openPage("people"),"quiet"));const view=mountFinancePreview(root,{initial:context||client?"income":"overview",contextMatter:context?.id??null,contextClient:client?.id??null,workspace:financeWorkspace,scope,data:()=>model.read(scope),allowed:()=>safe()&&key===scope&&page==="finance"});disposeFinance=()=>view.dispose();return;}
 if(page==="worktime"){heading(root,"רישום שעות עבודה");const scope=key;disposeWorktime=mountWorktime(root,{model:worktime,scope,matters:data.matters,allowed:()=>safe()&&key===scope,preferred:worktimePreferred,exit:returnFromWorktime});worktimePreferred=null;return;}
 if(page==="history"){history(root);return;}
 if(page==="today"){
  heading(root,currentRhythm.title);root.querySelector("h1").id="rhythm-heading";renderRhythmHeading();
  const scope=key,allowed=()=>safe()&&key===scope&&page==="today";
  const queue=queueEvents([...data.tasks.filter(t=>!t.done).map(t=>({...t,kind:"task.pending",workspace:scope})),...data.inbox.filter(i=>!i.read).map(i=>({...i,kind:"inbox.pending",workspace:scope}))],{workspace:scope,authorized:safe()});
  const pending=queue.filter(t=>t.kind==="task.pending"),incoming=queue.filter(i=>i.kind==="inbox.pending");
  const board=el("div",undefined,"palma-fluid-today");root.append(board);
  const focus=el("section",undefined,"panel palma-fluid-focus");applyAttentionProfile(focus,"browse");focus.dataset.state=pending.length?"pending":"empty";
  const title=el("h2",pending[0]?.title??"אין משימות פתוחות");title.id="fluid-today-focus";focus.setAttribute("aria-labelledby",title.id);focus.append(title);
  const count=pending.length===1?"משימה אחת פתוחה":pending.length+" משימות פתוחות";
  if(pending.length){
   const first=pending[0],matter=data.matters.find(m=>m.id===first.matter);
   focus.append(el("p",matter?matter.number+" · "+matter.title:count,"palma-fluid-count"));
   const actions=el("div",undefined,"palma-fluid-focus-actions");
   const review=btn("סקירה והשלמה",()=>{if(allowed()&&selectOne("task",first.id)){renderSuggestions();choose("task.complete");}},"primary");review.classList.remove("palma-optical-accent");
   const detail=el("div",undefined,"palma-fluid-context");detail.id="fluid-focus-context";detail.inert=true;detail.setAttribute("aria-hidden","true");
   const clip=el("div",undefined,"palma-fluid-context-clip"),inner=el("div",undefined,"palma-fluid-context-inner");
   inner.append(el("h3",matter?.title??"אין תיק משויך"));
   if(matter){const open=btn("פתיחת התיק",()=>{if(allowed())enterMatter(matter.id,open);},"quiet");inner.append(el("p",matter.type),open);}
   clip.append(inner);detail.append(clip);
   const toggle=el("button","פרטי משימה","quiet palma-disclosure-toggle");toggle.type="button";toggle.id="fluid-focus-toggle";toggle.append(icon("chevron"));
   actions.append(review,toggle);focus.append(actions,detail);
   const group=createInlineCardGroup({allowed});group.register({host:focus,toggle,detail});disposeInlineCards.push(()=>group.destroy());
  }else focus.append(btn("לכל המשימות",()=>{if(allowed())openPage("tasks");},"quiet"));
  board.append(focus);
  disposeWorktime=mountTimeDial(board,{model:worktime,scope,allowed,open:()=>openPage("worktime",null,null,{origin:board.querySelector(".palma-time-dial"),returnKey:"today-time"}),feedback});const dialAnchor=board.querySelector(".palma-time-dial");if(dialAnchor){dialAnchor.dataset.continuityKey="today-time";const entry=dialAnchor.querySelector(".palma-time-dial-entry");if(entry)entry.dataset.continuityFocus="true";}
  const q=el("section",undefined,"panel today-queue palma-fluid-agenda");applyAttentionProfile(q,"browse");q.setAttribute("aria-labelledby","fluid-agenda-title");
  const qhead=el("div",undefined,"palma-fluid-agenda-head"),qh=el("h2","דורש תשומת לב");qh.id="fluid-agenda-title";const agendaLabel=el("div",undefined,"palma-section-label");agendaLabel.append(qh,el("p",count,"muted"));
  qhead.append(agendaLabel,btn("לכל המשימות",()=>{if(allowed())openPage("tasks");},"quiet"));q.append(qhead);
  function agendaRow(host,kind,role,title,sub,action){
   row(host,title,sub,action);
   const r=host.lastElementChild,mark=el("span",undefined,"palma-fluid-row-mark");mark.dataset.role=role;mark.setAttribute("aria-hidden","true");mark.append(icon(kind));r.prepend(mark);
  }
  for(const t of pending.slice(1,3)){
   const matter=data.matters.find(m=>m.id===t.matter);
   agendaRow(q,"tasks","review",t.title,matter?"משימה פתוחה · "+matter.number:"משימה פתוחה",btn("סקירה",()=>{if(allowed()&&selectOne("task",t.id)){renderSuggestions();choose("task.complete");}},"quiet"));
  }
  if(pending.length>3)agendaRow(q,"tasks","review","משימות נוספות",String(pending.length-3)+" נוספות",btn("לכל המשימות",()=>{if(allowed())openPage("tasks");},"quiet"));
  const links=el("div",undefined,"palma-fluid-links");q.append(links);
  agendaRow(links,"inbox","info","תיבת קליטה",incoming.length+" פריטים ממתינים",btn("פתיחה",()=>{if(allowed())openPage("inbox");},"quiet"));
  agendaRow(links,"matters","neutral","תיקים",data.matters.length+" תיקים",btn("לכל התיקים",()=>{if(allowed())openPage("matters");},"quiet"));
  // FL-04: the SAME agenda surface moves into a native modal; no duplicated DOM,
  // screenshot, cached sensitive frame or delayed authorization. Close restores its anchor.
  const slot=el("div",undefined,"palma-fluid-agenda-slot");slot.append(q);root.append(slot);
  const expand=btn("הרחבת סדר היום",()=>toggleAgenda(),"quiet palma-fluid-agenda-expand");expand.setAttribute("aria-haspopup","dialog");expand.setAttribute("aria-expanded","false");expand.setAttribute("aria-controls","fluid-agenda-dialog");expand.append(icon("chevron"));expand.querySelector("path").setAttribute("d","M7 17 17 7M8 7h9v9");
  qhead.prepend(expand);
  const dialog=el("dialog",undefined,"palma-fluid-agenda-dialog");applyAttentionProfile(dialog,"inspect",{modal:true});dialog.id="fluid-agenda-dialog";dialog.setAttribute("aria-labelledby",qh.id);
  const close=btn("חזרה לתצוגה הרגילה",()=>closeAgenda(),"quiet palma-fluid-agenda-close");
  close.hidden=true;qhead.prepend(close);root.append(dialog);
  function animateGeometry(node,from,to){return morphSurface(node,from,to,{animate:allowed()&&!reduceMotion()});}
  const grab=el("button","", "quiet palma-fluid-agenda-grab");grab.type="button";grab.hidden=true;grab.setAttribute("aria-label","כיווץ סדר היום");grab.append(el("span"));grab.addEventListener("click",()=>closeAgenda());q.prepend(grab);
  let dragging=false;
  function clearDrag(){dragging=false;q.style.removeProperty("transform");q.removeAttribute("data-dragging");q.removeAttribute("data-detent");}
  function previewDrag(offset,armed){
   if(!allowed()||document.hidden)return;
   if(!dragging){cancelMotion(q);dragging=true;}
   q.dataset.dragging="true";q.dataset.detent=armed?"armed":"pending";
   q.style.transform="translateY("+offset+"px)";
  }
  function finishDrag(commit,offset){
   const from=q.getBoundingClientRect();clearDrag();
   if(!allowed()||document.hidden)return;
   if(commit){if(dialog.open)closeAgenda({from});else toggleAgenda({from});}
   else if(offset)animateGeometry(q,from,q.getBoundingClientRect());
  }
  const disposeDrag=[expand,grab].map(handle=>bindSurfaceDrag(handle,{isOpen:()=>dialog.open,allowed:()=>allowed()&&!document.hidden,preview:previewDrag,finish:finishDrag}));
  function closeAgenda({restore=true,animate=true,from=null}={}){
   if(!dialog.open)return;
   const origin=from??q.getBoundingClientRect();clearDrag();cancelMotion(dialog);dialog.close();
   if(!slot.isConnected||!allowed())return;
   slot.append(q);applyAttentionProfile(q,"browse");expand.hidden=false;expand.setAttribute("aria-expanded","false");close.hidden=true;grab.hidden=true;slot.style.removeProperty("min-block-size");
   if(restore)expand.focus({preventScroll:true});if(animate)animateGeometry(q,origin,q.getBoundingClientRect());
  }
  function toggleAgenda({from=null}={}){
   if(!allowed()||document.hidden||dialog.open||document.querySelector("dialog[open]"))return;
   const origin=from??q.getBoundingClientRect();clearDrag();cancelMotion(q);slot.style.minBlockSize=Math.ceil(slot.getBoundingClientRect().height)+"px";
   dialog.append(q);applyAttentionProfile(q,"inspect");expand.hidden=true;expand.setAttribute("aria-expanded","true");close.hidden=false;grab.hidden=false;
   dialog.showModal();close.focus({preventScroll:true});animateGeometry(q,origin,q.getBoundingClientRect());
  }
  dialog.addEventListener("cancel",e=>{e.preventDefault();closeAgenda();});
  const onHidden=()=>{if(document.hidden)closeAgenda({restore:false,animate:false});};
  document.addEventListener("visibilitychange",onHidden);
  disposeFluidAgenda=()=>{for(const dispose of disposeDrag)dispose();clearDrag();document.removeEventListener("visibilitychange",onHidden);cancelMotion(q);cancelMotion(dialog);if(dialog.open)dialog.close();dialog.remove();};
  return;
 }
 if(page==="inbox"){
  heading(root,"נכנס");
  const scope=key,allowed=()=>safe()&&key===scope&&page==="inbox"&&root.isConnected;
  const p=section(root,"תיבת קליטה",null,data.inbox.filter(i=>!i.read).length+" פריטים ממתינים","list");if(!data.inbox.length)emptyWorkList(p,"אין פריטים בתיבת הקליטה.");
  const review=mountActionReview(root,{family:"intake",allowed,idPrefix:"intake-review"});disposeActionReview=()=>review.destroy();
  for(const i of data.inbox){
   const matter=data.matters.find(m=>m.id===i.matter);
   const trigger=btn("קליטה ושיוך",()=>{if(!allowed()||!matter)return;review.open(trigger,{heading:"סקירת קליטת מסמך",notice:"קליטת מסמך דמה בלבד. אין העלאה, שליחה או OCR.",fields:[["מסמך",i.title],["מקור",i.source],["תיק יעד",matter.title+" · "+matter.number]],confirmLabel:"אישור קליטה",commit:()=>{
    if(!allowed())return null;const fresh=model.read(scope),item=fresh.inbox.find(x=>x.id===i.id);
    if(!item||item.read||item.matter!==matter.id||!fresh.matters.some(m=>m.id===matter.id)||!model.capture(scope,item.id))return null;
    return ()=>{openPage("matter",matter.id);say("מסמך דמה נקלט");};
   }});},"primary");
   trigger.disabled=!matter;
   row(p,i.title,i.source,i.read?semanticLabel(document,"success","שויך",{pill:true}):trigger);
  }return;
 }
 if(page==="matters"){heading(root,"תיקים");matterList(root,data.matters);return;}
 if(page==="create"){
  const scope=key,presetMatter=matterId,presetClient=comparisonId;
  const allowed=()=>safe()&&key===scope&&page==="create"&&matterId===presetMatter&&comparisonId===presetClient&&root.isConnected&&!document.hidden;
  const clients=data.people.filter(p=>p.kind==="client"),existingMatter=data.matters.some(m=>m.id===presetMatter),existingClient=clients.some(p=>p.id===presetClient);
  heading(root,"יצירה ושיוך","בחרו תיק ולקוח חדשים או קיימים. נתוני דמה בלבד.");
  const p=section(root,"פרטי היצירה והשיוך"),review=mountActionReview(root,{family:"creation",allowed,idPrefix:"creation-review"});disposeActionReview=()=>review.destroy();
  function field(label,options,value){
   const l=el("label",label),select=el("select");select.setAttribute("aria-label",label);
   for(const [id,text] of options){const o=el("option",text);o.value=id;select.append(o);}select.value=value;l.append(select);p.append(l);return select;
  }
  const m=field("תיק",[["none","ללא תיק"],["new","תיק דמה חדש"],...data.matters.map(m=>[m.id,m.number+" · "+m.title])],existingMatter?presetMatter:presetMatter==="new"||!presetClient?"new":"none");
  const client=field("לקוח",[["none","ללא לקוח"],["new","לקוח דמה חדש"],...clients.map(p=>[p.id,p.name])],existingClient?presetClient:presetClient==="new"||existingMatter?"new":"none");
  const status=el("p",undefined,"muted");status.setAttribute("role","status");p.append(status);
  const trigger=btn("צור תיק",()=>{
   if(!allowed())return;
   const draft={matter:m.value,client:client.value},preview=model.previewPractice(scope,draft);if(!preview)return;
   const label=draft.matter==="new"&&draft.client==="none"?"אישור יצירת תיק":draft.matter==="none"?"אישור יצירת לקוח":"אישור יצירה ושיוך";
   review.open(trigger,{heading:"סקירת יצירה ושיוך",notice:"נתוני דמה בלבד, ללא פרטים אישיים. השינוי יתבצע לאחר אישור.",fields:[["תיק",preview.matter],["לקוח",preview.client],["מרחב",WORKSPACE_NAMES[scope]]],confirmLabel:label,commit:()=>{
    if(!allowed())return null;const result=model.commitPractice(scope,draft);if(!result)return null;
    return ()=>{if(result.matterId)openPage("matter",result.matterId);else openPage("people");say("הפעולה הושלמה בסביבת ההתנסות");};
   }});
  },"primary");p.append(trigger,btn("חזרה ללא ביצוע",()=>{if(allowed())openPage(existingMatter?"matter":presetClient?"people":"matters",existingMatter?presetMatter:null);},"quiet"));
  const sync=()=>{const preview=model.previewPractice(scope,{matter:m.value,client:client.value});trigger.disabled=!preview;trigger.textContent=m.value==="new"&&client.value==="none"?"צור תיק":m.value==="none"&&client.value==="new"?"צור לקוח":"סקירת יצירה ושיוך";status.textContent=preview?preview.matter+" · "+preview.client:"יש לבחור שילוב חדש או שיוך שאינו קיים.";};
  m.addEventListener("change",sync);client.addEventListener("change",sync);sync();return;
 }
 if(page==="matter"){const m=data.matters.find(x=>x.id===matterId);if(!m){heading(root,"תיק אינו זמין");return;}renderMatterWorkspace(root,data,m);return;}
 if(page==="docs"){heading(root,"מסמכים","להשוואה, בחרו תחילה את גרסת המקור ואחריה את הגרסה החדשה.");docsList(root,data.documents);if(data.comparisons.length){let p=section(root,"השוואות אחרונות",null,data.comparisons.length+" השוואות","list");for(const c of data.comparisons){const action=btn("פתיחה",()=>openPage("comparison",null,c.id,{origin:action.closest(".row-item"),returnKey:c.id}));row(p,c.oldTitle+" ← "+c.newTitle,c.changes.length+" שינויים",action);p.lastElementChild.dataset.continuityKey=c.id;}}return;}
 if(page==="comparison"){const c=data.comparisons.find(x=>x.id===comparisonId);heading(root,"השוואת מסמכים","השוואת סעיפי דמה בלבד, ללא מנוע ההשוואה שבשרת.");if(!c)return;root.append(btn("חזרה למסמכים",()=>openPage("docs"),"quiet"));const p=section(root,c.changes.length+" שינויים",null,null,"reading");
 for(const change of c.changes){const item=el("article",undefined,"palma-comparison-change");item.append(el("h3",change.id+" · "+change.title),el("p",change.numeric?"שינוי מספרי · דרושה סקירה":"שינוי תוכן · דרושה סקירה","muted"));let g=el("div",undefined,"compare");for(const [label,text,cls] of [["לפני",change.before,"old"],["אחרי",change.after,"new"]]){let side=el("div",undefined,"change-side");side.append(el("small",label),el("p",text??"—",cls));g.append(side);}item.append(g);p.append(item);}if(!c.changes.length)p.append(el("p","לא נמצאו הבדלים בסעיפי הדמה."));return;}
 if(page==="tasks"){heading(root,"משימות");taskList(root,data.tasks);return;}
 if(page==="people"){heading(root,"אנשים");root.append(btn("הודעות ושיחות",()=>openAttention("messages"),"quiet"));peopleList(root,data);return;}
 if(page==="time"){heading(root,"זמן ומועדים","הדמו אינו מחשב מועדים משפטיים מחייבים.");let p=section(root,"סוגי זמן",null,null,"list");for(const [a,b,role] of [["יומן וזמינות","פגישות, זמינות ופגרות","appointment"],["מועדים משפטיים","מועדים לפי דין והחלטות","deadline"],["כרונולוגיית התיק","אירועים עובדתיים ומקורותיהם","factual"],["מועדי רשויות","מסים, מכס והגשות","authority"]])row(p,a,b,null,null,null,{titleRole:role});const scheduleScope=key;if(!scheduleSplits.has(scheduleScope))scheduleSplits.set(scheduleScope,createScheduleSplit({start:600,end:660,boundary:630,editable:true}));const planning=section(root,"תכנון יומן");disposeScheduleSplit=mountScheduleSplit(planning,{model:scheduleSplits.get(scheduleScope),allowed:()=>safe()&&key===scheduleScope&&page==="time"});
 if(!scheduleAdjustments.has(scheduleScope))scheduleAdjustments.set(scheduleScope,createScheduleAdjustment({windowStart:540,windowEnd:720,start:600,end:660,editable:true}));
 disposeScheduleAdjustment=mountScheduleAdjustment(planning,{model:scheduleAdjustments.get(scheduleScope),allowed:()=>safe()&&key===scheduleScope&&page==="time"});section(root,"בחירת תאריך ושעה").append(createTimePicker(document));const timeAction=btn("פתיחת Palma Time",()=>openPage("worktime",null,null,{origin:timeAction,returnKey:"calendar-time"}),"primary");timeAction.dataset.continuityKey="calendar-time";section(root,"רישום שעות עבודה").append(timeAction);return;}
 if(page==="help"){heading(root,"עזרה","נסה לקלוט טיוטה, לפתוח תיק, להשוות שתי גרסאות ולהשלים משימה. הנתונים נשמרים ברענון פנימי ומתאפסים בטעינה מחדש של הדפדפן.");root.append(btn("חזרה להיום",()=>openPage("today"),"primary"));return;}
 heading(root,"כלים");const scope=key;mountTools(root,{allowed:()=>safe()&&key===scope&&page==="tools",first:communication.firstTools(scope),order:navigation.tools,open:openPage,welcome:new URL("./welcome.html",import.meta.url).href,reset:()=>{continuity.cancel();returnTrail.clear();cancelPending();rewind.clear(key);model.reset(key);financeWorkspace.reset(key);worktime.reset(key);attention.reset(key);captureAudit.reset(key);sheilta.reset(key);communication.reset(key);openPage("today");}});
}
function renderNav(id,filter,{animate=true}={}){
 const n=$(id),ids=filter??navs.map(([p])=>p),existing=[...n.querySelectorAll("button[data-page]")],byId=new Map(existing.map(b=>[b.dataset.page,b]));
 applyBehaviorProfile(n,"navigation");applyAttentionProfile(n,"browse");n.classList.add("palma-glide-nav");
 const reordered=existing.length!==ids.length||ids.some((p,i)=>existing[i]?.dataset.page!==p);
 if(reordered){
  for(const b of existing)if(!ids.includes(b.dataset.page))b.remove();
  for(const p of ids){let b=byId.get(p);if(!b){b=btn("",()=>{if(!safe())return;if(p!==page)feedback();openPage(p);},"nav-button");b.dataset.page=p;b.append(icon(p),el("span",NAV_LABELS[p]));}n.append(b);}
 }
 const route=page==="matter"?"matters":page==="comparison"?"docs":page;
 const active=id==="mobile-nav"&&!ids.includes(route)&&["finance","sheilta"].includes(page)?"tools":route;
 for(const b of n.querySelectorAll("button[data-page]")){
  const p=b.dataset.page;if(p==="today"){b.querySelector("span").textContent=currentRhythm.label;drawCelestial(b.querySelector("svg"),currentRhythm,{size:id==="mobile-nav"?20:21,variant:"nav"});}
  b.disabled=!safe();if(safe()&&p===active)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");
 }glide(n,{animate:animate&&safe()&&!reordered});
}
const workspaceReveal=createElasticReveal($("workspace-name"),{reduced:reduceMotion,allowed:()=>safe()&&!document.hidden});
const workspaceEdge=createEdgeReveal($("workspace-name"),{allowed:()=>safe()&&!document.hidden,onInteract:()=>workspaceReveal.stop()});
let chooserReveals=[],chooserEdges=[];
function clearChooserEdges(){for(const e of chooserEdges)e.dispose();chooserEdges=[];}
function clearChooserReveals(){for(const r of chooserReveals)r.dispose();chooserReveals=[];}
const WORKSPACE_NAMES=Object.freeze({personal:"המרחב שלי",firm:"משרד עורכי דין להדגמה — מחלקה מסחרית ושותפים"});
const protectedLabel=el("span","מידע מוסתר");protectedLabel.id="workspace-protected";protectedLabel.hidden=true;$("workspace-control").append(protectedLabel);
function closeWorkspaceChooser(){
 const dialog=$("workspace-dialog");cancelEnter(dialog);clearChooserReveals();clearChooserEdges();if(dialog.open)dialog.close();$("workspace-choices").replaceChildren();$("workspace").setAttribute("aria-expanded","false");
}
function chooseWorkspace(next){
 if(!safe()||!Object.hasOwn(WORKSPACES,next))return;
 closeWorkspaceChooser();if(next===key)return;
 continuity.cancel();returnTrail.clear();cancelPending();sense.stop();key=next;ctx.switchWorkspace(WORKSPACES[key]);openPage("today");feedback();
}
function openWorkspaceChooser(){
 if(!safe()||document.hidden||$("workspace-dialog").open)return;
 workspaceReveal.stop({reset:true});setOmni(false);clearChooserReveals();clearChooserEdges();const choices=$("workspace-choices");choices.replaceChildren();
 for(const [id,label] of Object.entries(WORKSPACE_NAMES)){
  const line=el("div",undefined,"workspace-choice"),name=el("div",label,"workspace-name"),action=btn(id===key?"פעיל":"בחירה",()=>chooseWorkspace(id),id===key?"quiet":"primary");
  name.dir="auto";name.tabIndex=0;name.setAttribute("role","region");name.setAttribute("aria-label","שם מרחב עבודה");action.dataset.workspace=id;action.setAttribute("aria-label",(id===key?"מרחב פעיל: ":"בחירה: ")+label);
  if(id===key)action.setAttribute("aria-current","true");
  line.append(name,action);choices.append(line);
 }
 $("workspace-dialog").showModal();$("workspace").setAttribute("aria-expanded","true");motionEnter($("workspace-dialog"),"surface");
 for(const name of choices.querySelectorAll(".workspace-name")){const r=createElasticReveal(name,{reduced:reduceMotion,allowed:()=>safe()&&!document.hidden&&$("workspace-dialog").open});chooserReveals.push(r);chooserEdges.push(createEdgeReveal(name,{actionsHost:name.parentElement,allowed:()=>safe()&&!document.hidden&&$("workspace-dialog").open,onInteract:()=>r.stop()}));r.play();}
}
$("workspace").addEventListener("click",()=>{feedback();openWorkspaceChooser();});
let workspacePointer=null,workspaceDrag=false;
$("workspace-name").addEventListener("pointerdown",e=>{workspacePointer={id:e.pointerId,x:e.clientX,y:e.clientY};workspaceDrag=false;});
$("workspace-name").addEventListener("pointermove",e=>{if(workspacePointer?.id===e.pointerId&&Math.hypot(e.clientX-workspacePointer.x,e.clientY-workspacePointer.y)>8)workspaceDrag=true;});
$("workspace-name").addEventListener("pointercancel",()=>{workspaceDrag=true;workspacePointer=null;});
$("workspace-name").addEventListener("pointerup",()=>{workspacePointer=null;});
$("workspace-name").addEventListener("click",e=>{if(e.detail!==0&&workspaceDrag){workspaceDrag=false;return;}openWorkspaceChooser();});
$("workspace-name").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openWorkspaceChooser();}});
$("workspace-close").addEventListener("click",closeWorkspaceChooser);
$("workspace-dialog").addEventListener("cancel",e=>{e.preventDefault();closeWorkspaceChooser();});
$("workspace-dialog").addEventListener("close",()=>{if(!$("workspace-dialog").open){clearChooserReveals();clearChooserEdges();$("workspace-choices").replaceChildren();$("workspace").setAttribute("aria-expanded","false");}});
function render(){clearPullPocket();hideTip();closePrecisionDialogs(false);closeAttention(false);closeCaptureDialog();captureAudit.cancelDisable();closeFocusReview({invalidate:false,restore:false});cancelDockDrag();closeShelf();previewReveal?.hide();previewReveal=null;closeWorkspaceChooser();const state=ctx.snapshot(),allowed=safe(),name=$("workspace-name"),changed=allowed&&name.textContent!==WORKSPACE_NAMES[key];if(!allowed){workspaceReveal.stop({reset:true});name.replaceChildren();$("status").textContent=state.locked?"סביבת העבודה נעולה":"מצב פרטיות";}else if(name.textContent!==WORKSPACE_NAMES[key]){name.textContent=WORKSPACE_NAMES[key];name.scrollLeft=0;}document.documentElement.dataset.protection=allowed?"normal":state.locked?"locked":"privacy";$("workspace-control").dataset.kind=allowed?key:"protected";$("workspace-symbol").replaceChildren(icon(allowed?(key==="firm"?"firm":"people"):(state.locked?"lock":"privacy")));$("workspace").disabled=!allowed;name.hidden=!allowed;workspaceEdge.refresh();if(changed)workspaceReveal.play({delay:$("brand-name").hidden?350:1500});protectedLabel.hidden=allowed;$("reset").disabled=!allowed;setOmni(omniOpen);$("query").value=allowed?state.query:"";$("review").replaceChildren();renderNav("desktop-nav");renderNav("mobile-nav",navigation.mobile);applyRailMode({preserveGlide:true});updateAttention();renderContent();renderSuggestions();}
// A native modal provides focus containment and disables background pointer/keyboard interaction.
let reviewOrigin=null;
function openFocusReview(title,origin){
 if(!safe()||!dockMounted)return;
 cancelDockDrag();closeShelf();setOmni(false);
 const d=$("focus-review");reviewOrigin=origin;title.id="focus-review-title";
 $("focus-review-body").append($("review"));d.showModal();d.scrollTop=0;
 title.focus({preventScroll:true});motionEnter(d,"surface");
}
function closeFocusReview({invalidate=true,restore=true}={}){
 const d=$("focus-review");if(!d.open)return;
 const origin=reviewOrigin;reviewOrigin=null;
 const x=window.scrollX,y=window.scrollY;
 cancelEnter(d);d.close();
 const out=$("review");cancelEnter(out);out.replaceChildren();delete out.dataset.mode;
 $("omni").insertBefore(out,$("suggestions"));
 if(invalidate&&safe()){const state=ctx.snapshot();ctx.setQuery(state.query);}
 if(restore){const target=origin?.isConnected&&origin.getClientRects().length&&!origin.disabled?origin:$("omni-toggle");target.focus({preventScroll:true});window.scrollTo({left:x,top:y,behavior:"instant"});}
}
$("focus-review").addEventListener("cancel",e=>{e.preventDefault();if(!busy)closeFocusReview();});
$("focus-review-cancel").addEventListener("click",()=>{if(!busy)closeFocusReview();});
// Keep one live set of controls and the same intent registry in both variants.
let shelfOpen=false,dockMounted=false;
// Retire the pilot flag; all mobile sessions use Adaptive Dock.
try{localStorage.removeItem("palma-dock-pilot");}catch{}
const dockMedia=matchMedia("(max-width:700px)");
// Persist only a nonsensitive view preference, never workspace content.
const railModes=["full","compact","focus"],railLabels={full:"מלאה",compact:"קומפקטית",focus:"מיקוד"};
let railMode="full";
railMode=scopedPreferences.read("rail");
function applyRailMode({preserveGlide=false}={}){
 document.documentElement.dataset.rail=railMode;
 const next=railModes[(railModes.indexOf(railMode)+1)%railModes.length],control=$("rail-view");
 control.hidden=dockMedia.matches||!safe();
 const label="תצוגת ניווט: "+railLabels[railMode]+". מעבר לתצוגה "+railLabels[next];
 control.setAttribute("aria-label",label);control.dataset.tooltip=label;
 $("rail-view-line").setAttribute("d",railMode==="full"?"M16 4v16":railMode==="compact"?"M19 4v16":"");
 if(!preserveGlide)glide($("desktop-nav"),{animate:false});
}

const dockRoot=$("adaptive-dock"),grip=$("dock-grip"),shelf=$("dock-shelf");
const dockGeometry=createDockGeometry({win:window,root:dockRoot,base:$("dock-surface"),active:()=>dockMounted});
const brandAnchor=$("brand").parentNode, mobileBrandHome=brandAnchor.parentNode, query=$("query"), mobileQueryHome=query.parentNode;
const original={nav:$("mobile-nav").parentNode,omni:$("omni").parentNode,toggle:$("omni-toggle").parentNode,recovery:$("recovery").parentNode};
function syncDock(){
 grip.disabled=!safe()||omniOpen||!dockMounted;
 grip.setAttribute("aria-expanded",String(shelfOpen));
 grip.querySelector("span").textContent=shelfOpen?"צמצום":"קיצורים";
 dockRoot.dataset.mode=omniOpen?"focus":shelfOpen?"shelf":"rest";
}
function closeShelf(){
 cancelMotion(shelf);cancelEnter(shelf);shelfOpen=false;shelf.hidden=true;shelf.inert=false;shelf.removeAttribute("aria-hidden");shelf.replaceChildren();shelf.style.removeProperty("max-height");shelf.style.removeProperty("overflow");syncDock();
}
function fillShelf(){
 shelf.replaceChildren();
 const h=el("h2","פעולות מהירות"),shelfHead=el("div",undefined,"palma-shelf-heading");shelfHead.append(h,btn("רענון העמוד הנוכחי",()=>{closeShelf();$("main").focus({preventScroll:true});refreshCurrent();},"quiet"));shelf.append(shelfHead);
 // Only already-implemented, authorized routes; no fabricated create/scan actions.
 const actions=[["create","תיק חדש","create"],["worktime","מדידת זמן","worktime"],["finance","כספים","finance"],["sheilta","שאילתא","sheilta"],["docs","מסמכים","docs"],["tasks","משימות","tasks"],["time","זמן ומועדים","time"],["settings","הגדרות","settings"]];
 const grid=el("div",undefined,"dock-quick-grid");
 for(const [route,label,symbol] of navigation.shortcuts.map(id=>actions.find(([route])=>route===id)).filter(Boolean).filter(([route])=>route!==page||route==="settings")){const a=btn("",()=>{if(!safe())return;feedback();openPage(route,route==="sheilta"&&page==="matter"?matterId:null);},"quiet");a.append(icon(symbol),el("span",label));grid.append(a);}
 shelf.append(grid);
}
function setShelf(open,{feedbackOnChange=true,fromDrag=false}={}){
 if(!dockMounted||!safe()||omniOpen){closeShelf();return;}
 const changed=shelfOpen!==open,from=shelf.hidden?0:shelf.getBoundingClientRect().height;
 cancelMotion(shelf);shelf.style.removeProperty("max-height");shelf.style.removeProperty("overflow");shelf.removeAttribute("aria-hidden");
 if(open){
  if(shelf.hidden||!fromDrag)fillShelf();shelfOpen=true;shelf.hidden=false;shelf.inert=false;shelf.scrollTop=0;syncDock();
  if(!reduceMotion()&&fromDrag&&shelf.animate){
   const to=shelf.getBoundingClientRect().height;
   if(Math.abs(to-from)>1){shelf.style.overflow="hidden";const a=animateVisual(shelf,[{maxHeight:from+"px"},{maxHeight:to+"px"}],{duration:240,easing:"cubic-bezier(.2,.8,.2,1)"});if(a){a.addEventListener("finish",()=>shelf.style.removeProperty("overflow"),{once:true});a.addEventListener("cancel",()=>shelf.style.removeProperty("overflow"),{once:true});}else shelf.style.removeProperty("overflow");}
  }else if(changed)motionEnter(shelf,"context");
 }else if(fromDrag&&from>1&&!reduceMotion()&&shelf.animate){
  shelfOpen=false;shelf.inert=true;shelf.setAttribute("aria-hidden","true");syncDock();shelf.style.overflow="hidden";
  const a=animateVisual(shelf,[{maxHeight:from+"px"},{maxHeight:"0px"}],{duration:180,easing:"cubic-bezier(.2,.8,.2,1)"});
  if(a)a.addEventListener("finish",()=>{if(!shelfOpen)closeShelf();},{once:true});else closeShelf();
 }else closeShelf();
 if(changed&&feedbackOnChange)sense.emit("snap",{userInitiated:true,confirmed:true});
}
const cancelDockDrag=bindDockGrip(grip,{isOpen:()=>shelfOpen,canStart:()=>dockMounted&&safe()&&!omniOpen&&!document.hidden,preview:p=>{
 if(p===null){shelf.style.removeProperty("max-height");shelf.style.removeProperty("overflow");shelf.inert=false;if(!shelfOpen){closeShelf();}return;}
 if(!safe())return;
 cancelMotion(shelf);
 if(shelf.hidden){fillShelf();shelf.hidden=false;}
 shelf.inert=true;shelf.removeAttribute("aria-hidden");shelf.style.overflow="hidden";
 const natural=shelf.scrollHeight;shelf.style.maxHeight=dockPreviewHeight(p,natural);
},settle:(open,options)=>setShelf(open,options),toggle:()=>setShelf(!shelfOpen)});
function sizeDock(){dockGeometry.schedule();}
function mountDock(){
 closePrecisionDialogs(false);closeAttention(false);
 const next=dockMedia.matches;
 if(next!==dockMounted)closeFocusReview();cancelDockDrag();closeShelf();
 if(next!==dockMounted){
  dockMounted=next;
  if(next){$("dock-command").prepend($("omni-toggle"));$("dock-focus").append($("omni"));$("dock-navigation").append($("mobile-nav"));$("dock-accessory").append($("recovery"));}
  else{original.toggle.prepend($("omni-toggle"));original.omni.append($("omni"));original.nav.append($("mobile-nav"));original.recovery.append($("recovery"));}
 }
 // Move the existing nodes, not copies: one identity, query, and intent registry.
 const brandHome=next?mobileBrandHome:$("rail-brand");
 if(brandAnchor.parentNode!==brandHome)brandHome.prepend(brandAnchor);
 const queryHome=next?mobileQueryHome:$("desktop-query-slot");
 if(query.parentNode!==queryHome){if(next)queryHome.insertBefore(query,$("review"));else queryHome.append(query);}
 const panelHome=next?$("dock-focus"):$("desktop-command");
 if($("omni").parentNode!==panelHome)panelHome.append($("omni"));
 query.placeholder=next?"חיפוש ופעולות בשאילתא":"שאילתא · חיפוש ופעולות";
 dockRoot.hidden=!next;document.documentElement.dataset.dock=next?"adaptive":"baseline";applyRailMode();
 syncDock();sizeDock();glide($("mobile-nav"),{animate:false});
}
dockMedia.addEventListener("change",mountDock);
window.visualViewport?.addEventListener("resize",sizeDock);
window.visualViewport?.addEventListener("scroll",sizeDock);
document.addEventListener("focusin",sizeDock);document.addEventListener("focusout",sizeDock);
if(typeof ResizeObserver!=="undefined")new ResizeObserver(sizeDock).observe($("dock-surface"));
window.addEventListener("resize",()=>{cancelDockDrag();sizeDock();});
$("rail-view").addEventListener("click",()=>{if(dockMedia.matches||!safe()||busy)return;hideBrand();railMode=railModes[(railModes.indexOf(railMode)+1)%railModes.length];scopedPreferences.save("rail",railMode,"device");applyRailMode();feedback();say("תצוגת ניווט "+railLabels[railMode]);});
$("settings-toggle").addEventListener("click",()=>{if(!safe())return;closeWorkspaceChooser();feedback();openPage("settings");});
appearance=scopedPreferences.read("appearance");
function reduceMotion(){return !appearance.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;}
function applyAppearance(persist=true){document.documentElement.dataset.optical=appearance.material?"enhanced":"baseline";document.documentElement.dataset.motion=appearance.motion?"full":"reduce";if(!appearance.motion){continuity.cancel();cancelMotion(document.documentElement);}if(persist)scopedPreferences.save("appearance",appearance,preferenceScope);}
applyAppearance(false);
themeChoice=scopedPreferences.read("theme");
function applyTheme(persist=true){dark=themeChoice==="system"?matchMedia("(prefers-color-scheme:dark)").matches:themeChoice==="dark";document.documentElement.dataset.theme=dark?"dark":"light";document.documentElement.style.colorScheme=dark?"dark":"light";if(persist)scopedPreferences.save("theme",themeChoice,preferenceScope);}
applyTheme(false);
matchMedia("(prefers-color-scheme:dark)").addEventListener("change",()=>{if(themeChoice==="system")applyTheme(false);});
const brandReveal=createBrandReveal($("brand-name"),{reduced:reduceMotion,coupled:true});
function hideBrand(){brandReveal.hide();}
function showBrand(manual=false){if(document.hidden||(!dockMedia.matches&&railMode==="focus")||(!manual&&!appearance.dynamicLogo))return;workspaceReveal.stop({reset:true});brandReveal.show({animate:appearance.dynamicLogo});}
$("brand").addEventListener("click",()=>{feedback();showBrand(true);});
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",()=>{if(reduceMotion()){continuity.cancel();cancelMotion(document.documentElement);cancelDockDrag();if(!shelfOpen)closeShelf();else{shelf.style.removeProperty("overflow");shelf.style.removeProperty("max-height");}}hideBrand();previewReveal?.hide();workspaceReveal.stop({reset:true});clearChooserReveals();});
const appleShortcut=/Mac|iPhone|iPad|iPod/i.test(navigator.userAgentData?.platform||navigator.platform||"");
document.querySelector(".desktop-shortcut").textContent=appleShortcut?"⌘ K":"Ctrl K";
$("omni-toggle").setAttribute("aria-keyshortcuts","Control+K Meta+K");
$("omni-toggle").addEventListener("click",()=>{feedback();if(!omniOpen&&focusSheiltaQuestion())return;if(!dockMounted&&omniOpen){dismissDesktopOmni();return;}setOmni(!omniOpen);if(omniOpen)$("query").focus();});
$("desktop-command").addEventListener("keydown",desktopResultKeys);
document.addEventListener("pointerdown",e=>{if(!dockMounted&&omniOpen&&!$("desktop-command").contains(e.target)&&!$("recovery").contains(e.target))dismissDesktopOmni();},{capture:true});
document.addEventListener("focusin",e=>{if(!dockMounted&&omniOpen&&!$("desktop-command").contains(e.target)&&!$("recovery").contains(e.target))dismissDesktopOmni();});
$("reset").addEventListener("click",()=>{if(safe()){continuity.cancel();returnTrail.clear();cancelPending();rewind.clear(key);model.reset(key);financeWorkspace.reset(key);worktime.reset(key);attention.reset(key);sheilta.reset(key);communication.reset(key);openPage("today");}});
$("query").addEventListener("focus",()=>{if(!dockMounted&&safe()&&!omniOpen)setOmni(true);});
$("query").addEventListener("click",()=>{if(!dockMounted&&safe()&&!omniOpen)setOmni(true);});
$("query").addEventListener("input",e=>{if(!safe()){e.target.value="";return;}if(!omniOpen)setOmni(true);if(grace.active())cancelPending();ctx.setQuery(e.target.value);$("review").replaceChildren();renderSuggestions();});
window.addEventListener("resize",()=>{continuity.cancel();workspaceReveal.stop({reset:true});clearChooserReveals();for(const id of ["desktop-nav","mobile-nav"])glide($(id),{animate:false});const finance=$("content").querySelector(".pf-nav");if(finance)glide(finance,{animate:false});});
window.addEventListener("wheel",()=>continuity.cancel(),{passive:true});window.visualViewport?.addEventListener("resize",()=>continuity.cancel());
document.addEventListener("pointerdown",()=>{continuity.cancel();if(prefs.sound)tone.prime();},{capture:true});
document.addEventListener("keydown",()=>{if(prefs.sound)tone.prime();},{capture:true});
document.addEventListener("visibilitychange",()=>{if(document.hidden){continuity.cancel();returnTrail.clear();closePrecisionDialogs(false);closeAttention(false);captureNotice=null;closeCaptureDialog();captureAudit.cancelDisable();workspaceReveal.stop({reset:true});closeFocusReview({restore:false});cancelDockDrag();closeShelf();setOmni(false);closeWorkspaceChooser();cancelPending();sense.stop();cancelMotion($("content"));cancelMotion($("desktop-nav"));cancelMotion($("mobile-nav"));hideBrand();previewReveal?.hide();}});
document.addEventListener("keydown",e=>{if(document.querySelector("dialog[open]")){if((e.ctrlKey||e.metaKey)&&["k","z","y"].includes(e.key.toLowerCase()))e.preventDefault();return;}if((e.ctrlKey||e.metaKey)&&!e.altKey&&["z","y"].includes(e.key.toLowerCase())&&safe()&&!e.target.closest?.("input,textarea,select,[contenteditable]:not([contenteditable=false])")){const dir=e.shiftKey||e.key.toLowerCase()==="y"?"redo":"undo";if(rewind.state(key)[dir]&&!grace.active()){e.preventDefault();recover(dir);}return;}if(e.key==="Escape"&&shelfOpen){e.preventDefault();closeShelf();grip.focus();return;}if(e.key==="Escape"&&omniOpen&&($("omni").contains(document.activeElement)||document.activeElement===$("omni-toggle")||document.activeElement===$("query"))){if(busy)return;e.preventDefault();if(dockMounted)setOmni(false);else dismissDesktopOmni();$("omni-toggle").focus({preventScroll:true});return;}if(!e.isComposing&&(e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==="k"&&safe()){e.preventDefault();setOmni(true);$("query").focus();}});
function nativeZoomActive(){const scale=window.visualViewport?.scale;return Number.isFinite(scale)&&Math.abs(scale-1)>.02;}
function canPull(){return !nativeZoomActive()&&safe()&&!busy&&!grace.active()&&!document.hidden&&!omniOpen&&!shelfOpen&&!document.querySelector("dialog[open]")&&!document.activeElement?.closest?.("input,textarea,select,[contenteditable=true]");}
function refreshCurrent(deep=false){
 if(!canPull())return false;
 // Synthetic source is already local: refresh the projection, not the JS runtime.
 // Stateful pickers, worktime draft forms and settings keep their local fields.
 if(!["worktime","time","settings"].includes(page)&&!$("content").querySelector("input:not([type=checkbox]),textarea,select,[contenteditable=true]")){
  const top=window.scrollY;cancelMotion($("content"));renderContent();window.scrollTo({top,left:0,behavior:"instant"});reveal($("content"));
 }else {say("הטופס נשאר פתוח כדי לשמור על המידע. לטעינה מחדש יש להשתמש בפעולה המפורשת.");return false;}
 if(deep){updateAttention();renderSuggestions();renderRhythmHeading();}
 say(deep?"נתוני הדמה נקראו מחדש מהזיכרון המקומי · אין שרת או מטמון נתונים":"התצוגה הנוכחית נטענה מחדש מנתוני הדמה");sense.emit("selection",{userInitiated:true});return true;
}

// Desktop command tips: one overlay, no native duplicate, never show private data.
const tip=$("palma-desktop-tooltip"),tipMedia=matchMedia("(min-width:701px) and (hover:hover) and (pointer:fine)");
const tipSelector=".compact-header button, #desktop-nav .nav-button, #rail-brand button";
let tipTarget=null,tipTimer=null,tipDismiss=null;
for(const control of document.querySelectorAll(tipSelector)){if(control.title){control.dataset.tooltip=control.title;control.removeAttribute("title");}}
function tipLabel(control){return control?.dataset.tooltip||control?.getAttribute("aria-label")||control?.textContent.trim();}
function hideTip(){
 clearTimeout(tipTimer);clearTimeout(tipDismiss);tipTimer=tipDismiss=null;
 if(tipTarget){const ids=(tipTarget.getAttribute("aria-describedby")||"").split(/\s+/).filter(x=>x&&x!==tip.id);if(ids.length)tipTarget.setAttribute("aria-describedby",ids.join(" "));else tipTarget.removeAttribute("aria-describedby");}
 tipTarget=null;tip.hidden=true;tip.textContent="";
}
function showTip(control,delay){
 hideTip();
 if(!tipMedia.matches||!safe()||!control||!tipLabel(control)||control.hidden||control.disabled||!control.getClientRects().length||document.querySelector("dialog[open]"))return;
 tipTarget=control;
 tipTimer=setTimeout(()=>{
  if(tipTarget!==control||!safe()||document.hidden||!tipMedia.matches||!control.isConnected||control.disabled||!control.getClientRects().length||document.querySelector("dialog[open]")){hideTip();return;}
  tip.textContent=tipLabel(control);tip.hidden=false;
  const ids=new Set((control.getAttribute("aria-describedby")||"").split(/\s+/).filter(Boolean));ids.add(tip.id);control.setAttribute("aria-describedby",[...ids].join(" "));
  const r=control.getBoundingClientRect(),t=tip.getBoundingClientRect();
  const x=Math.max(8,Math.min(innerWidth-t.width-8,r.left+(r.width-t.width)/2));
  const y=r.bottom+8+t.height<=innerHeight?r.bottom+8:Math.max(8,r.top-t.height-8);
  tip.style.left=x+"px";tip.style.top=y+"px";
 },delay);
}
function deferHideTip(){clearTimeout(tipDismiss);tipDismiss=setTimeout(()=>{if(!tip.matches(":hover")&&!tipTarget?.matches(":hover")&&document.activeElement!==tipTarget)hideTip();},180);}
document.addEventListener("pointerover",e=>{if(e.pointerType!=="mouse"&&e.pointerType!=="pen")return;const control=e.target.closest?.(tipSelector);if(control&&control!==tipTarget)showTip(control,1200);else if(control===tipTarget||tip.contains(e.target))clearTimeout(tipDismiss);});
document.addEventListener("pointerout",e=>{if(tipTarget&&(tipTarget.contains(e.target)||tip.contains(e.target))&&!tipTarget.contains(e.relatedTarget)&&!tip.contains(e.relatedTarget)){if(tip.hidden&&document.activeElement!==tipTarget)hideTip();else deferHideTip();}});
document.addEventListener("focusin",e=>{const control=e.target.closest?.(tipSelector);if(control?.matches(":focus-visible"))showTip(control,250);else if(control!==tipTarget)hideTip();});
document.addEventListener("focusout",e=>{if(e.target===tipTarget)hideTip();});
document.addEventListener("pointerdown",e=>{if(!tip.contains(e.target))hideTip();});
document.addEventListener("keydown",e=>{if(e.key==="Escape")hideTip();});
document.addEventListener("visibilitychange",hideTip);window.addEventListener("resize",hideTip);window.addEventListener("scroll",hideTip,{passive:true});tipMedia.addEventListener("change",hideTip);
// Pull Pocket: direct manipulation opens real space below the stationary header.
const pocket=$("pull-preview"),pullTitle=pocket.querySelector("strong"),pullHint=pocket.querySelector(".palma-pull-hint"),pullGlyph=pocket.querySelector(".palma-pull-icon"),pullRing=pocket.querySelector(".palma-pull-progress");
const pullIcons=["M16 8v15m-5-5 5 5 5-5","M22 11V6m0 5h-5m5 0a8 8 0 1 0 1 9","M7 15l9-8 9 8v10h-7v-7h-4v7H7z","M8 12a9 9 0 0 1 15-2l2 3m0-6v6h-6M24 20a9 9 0 0 1-15 2l-2-3m0 6v-6h6"];
let pocketTimer=null,pocketGeneration=0;
function clearPullPocket(){
 clearTimeout(pocketTimer);pocketTimer=null;pocketGeneration++;
 pocket.hidden=true;pocket.removeAttribute("data-phase");pocket.removeAttribute("data-stage");pocket.style.removeProperty("--pull-space");document.documentElement.removeAttribute("data-pulling");
}
function settlePullPocket(){
 clearTimeout(pocketTimer);const ticket=++pocketGeneration;
 if(pocket.hidden||reduceMotion()||document.hidden||!safe()||!dockMedia.matches){clearPullPocket();return;}
 pocket.dataset.phase="settling";pocket.style.setProperty("--pull-space","0px");
 pocketTimer=setTimeout(()=>{if(ticket===pocketGeneration)clearPullPocket();},260);
}
function pullReceipt(ok,label,hint){
 clearTimeout(pocketTimer);const ticket=++pocketGeneration;
 if(!safe()||document.hidden||!dockMedia.matches){clearPullPocket();return;}
 pocket.hidden=false;document.documentElement.dataset.pulling="true";
 pocket.dataset.phase=ok?"complete":"retained";pocket.removeAttribute("data-stage");
 pocket.style.setProperty("--pull-space","56px");pullTitle.textContent=label;pullHint.textContent=hint;
 pullGlyph.setAttribute("d",ok?"m9 16 5 5 9-10":"M16 10v7m0 4v1");pullRing.setAttribute("stroke-dashoffset","0");
 pocketTimer=setTimeout(()=>{if(ticket===pocketGeneration)settlePullPocket();},850);
}
bindPullLadder({canStart:()=>dockMedia.matches&&canPull(),home:()=>page==="today",
 onPreview:(p,release)=>{if(!p){if(!release?.action)settlePullPocket();return;}
  clearTimeout(pocketTimer);pocketGeneration++;
  const stage=p.home&&p.stage===2?1:p.stage;
  pocket.hidden=false;document.documentElement.dataset.pulling="true";pocket.dataset.phase="drag";pocket.dataset.stage=String(stage);
  pocket.style.setProperty("--pull-space",Math.round(pullOffset(p.distance))+"px");
  pullTitle.textContent=["משוך לרענון","רענון","היום","רענון עמוק"][stage];
  pullHint.textContent=stage===0?"":stage===3?"שחרור לפתיחת אישור טעינה מחדש":p.home?"שחרור לרענון · המשך לטעינה מחדש":"שחרור לביצוע · המשך לשלב הבא";
  pullGlyph.setAttribute("d",pullIcons[stage]);
  pullRing.setAttribute("stroke-dashoffset",String(1-pullProgress(p.distance,p.stage,p.home)));
 },onThreshold:n=>{if(page==="today"&&n===2)return;sense.emit(n===1?"threshold":"snap",{userInitiated:true});},onAction:action=>{
  if(!canPull()){clearPullPocket();return;}
  if(action==="refresh"){const ok=refreshCurrent();pullReceipt(ok,ok?"התצוגה רועננה":"הטופס נשמר",ok?"נתוני דמה מקומיים":"לא בוצעה טעינה מחדש");}
  else if(action==="home"){clearPullPocket();feedback();openPage("today");pullReceipt(true,"חזרת להיום","");}
  else if(action==="deep"){clearPullPocket();openReload($("main"));}
 }});
document.addEventListener("visibilitychange",()=>{if(document.hidden)clearPullPocket();});
window.addEventListener("resize",clearPullPocket);
window.visualViewport?.addEventListener("resize",()=>{if(nativeZoomActive())clearPullPocket();});
dockMedia.addEventListener("change",clearPullPocket);

let attentionChannel=null,attentionOrigin=null,attentionScope=null;
const attentionLabels={alerts:"התראות",messages:"הודעות"};
function updateAttention(){
 updateRewind();
 const permitted=safe()&&!document.hidden;
 const counts=permitted?attention.counts(key):{alerts:0,messages:0};
 for(const channel of ["alerts","messages"]){
  const b=$("attention-"+channel),badge=b.querySelector(".palma-attention-count"),n=counts[channel];
  b.hidden=!permitted;b.disabled=!permitted;badge.textContent=attentionCount(n);badge.hidden=!n;
  b.setAttribute("aria-label",attentionLabels[channel]+(n?", "+n+(channel==="alerts"?" חדשות":" שיחות שלא נקראו"):""));
 }
}
function closeAttention(restore=true){
 const d=$("attention-dialog"),origin=attentionOrigin,wasOpen=d.open;
 attentionChannel=null;attentionScope=null;attentionOrigin=null;delete d.dataset.channel;delete d.dataset.view;
 cancelMotion(d);cancelEnter(d);if(wasOpen)d.close();$("attention-content").replaceChildren();$("attention-title").textContent="";
 if(restore&&wasOpen&&safe()&&origin?.isConnected&&!origin.hidden)origin.focus({preventScroll:true});
}
function drawAttention(detailId=null,{transition=false}={}){
 if(!safe()||document.hidden||attentionScope!==key||!attentionChannel||!$("attention-dialog").open){closeAttention(false);return;}
 const channel=attentionChannel,root=$("attention-content"),rows=attention.list(key,channel),title=$("attention-title");$("attention-dialog").dataset.view=detailId?"thread":"list";
 cancelMotion(root);root.replaceChildren();title.textContent=attentionLabels[channel];$("attention-dialog").dataset.channel=channel;
 if(detailId){
  const r=rows.find(x=>x.id===detailId);if(!r)return;
  title.textContent=r.title;const scope=key;mountConversation(root,{semanticLabel,scope,seed:r,store:communication,data:model.read(scope),allowed:()=>safe()&&!document.hidden&&key===scope&&attentionScope===scope&&attentionChannel==="messages"&&$("attention-dialog").open,back:()=>{drawAttention(null,{transition:true});title.focus({preventScroll:true});},onArrival:node=>{if(safe()&&attentionScope===scope)motionEnter(node,"context");},openDocument:d=>{closeAttention(false);openPage("matter",d.matter);}});
  attention.read(key,channel,r.id);updateAttention();title.focus({preventScroll:true});if(transition)motionEnter(root,"context");return;
 }
 root.append(el("p",channel==="messages"?"שיחות במרחב הנוכחי":"התראות מקצועיות במרחב הנוכחי","muted"));
 if(!rows.length)root.append(el("p","אין פריטים להצגה."));
 for(const r of rows){
  const item=el("article",undefined,"palma-attention-item"),body=el("div",undefined,"palma-attention-body"),head=el("h3",r.title);
  const last=channel==="messages"?communication.messages(key,r).at(-1):null;if(channel==="messages"){item.classList.add("palma-dm-list-row");item.append(el("div",r.title.slice(0,2),"avatar"));}const readState=semanticLabel(document,r.unread?"info":"neutral",r.unread?"חדש":"נקרא",{pill:true});readState.classList.add("palma-attention-read-state");body.append(head,el("p",channel==="messages"?(last?.text||"מסמך מקושר"):r.detail,"muted"),readState);
  item.dataset.unread=String(r.unread);item.append(body);
  if(channel==="messages")item.append(decorateAction(btn("פתיחת שיחה",()=>drawAttention(r.id,{transition:true}),"quiet"),{symbol:"messages"}));
  else{
   if(r.unread)item.append(decorateAction(btn("סמן כנקרא",()=>{if(!safe()||attentionScope!==key)return;attention.read(key,channel,r.id);updateAttention();drawAttention();title.focus();say("ההתראה סומנה כנקראה");},"quiet"),{kind:"tertiary",symbol:"check"}));
   item.append(decorateAction(btn("פתיחה",()=>{if(!safe()||attentionScope!==key)return;attention.read(key,channel,r.id);closeAttention(false);openPage(r.route);},"quiet"),{symbol:r.route}));
  }
  root.append(item);
 }
 if(transition)motionEnter(root,"context");
}
function openAttention(channel){
 if(!safe()||document.hidden||busy||grace.active()||!["alerts","messages"].includes(channel)||document.querySelector("dialog[open]"))return;
 const d=$("attention-dialog");applyBehaviorProfile(d,"attention");applyAttentionProfile(d,"inspect",{modal:true});attentionOrigin=document.activeElement;attentionChannel=channel;attentionScope=key;
 setOmni(false);closeShelf();d.showModal();d.scrollTop=0;drawAttention();$("attention-title").focus({preventScroll:true});motionEnter(d,"surface");feedback();
}
for(const channel of ["alerts","messages"])$("attention-"+channel).addEventListener("click",()=>openAttention(channel));
$("attention-close").addEventListener("click",()=>closeAttention());
$("attention-dialog").addEventListener("cancel",e=>{e.preventDefault();closeAttention();});
document.addEventListener("visibilitychange",updateAttention);


const compactRewind=matchMedia("(max-width:360px), (min-width:701px) and (max-width:1000px)");
function updateRewind(){
 const b=$("rewind-quick"),permitted=safe()&&!document.hidden&&!busy&&!grace.active();
 const state=permitted?rewind.state(key):{undo:0,redo:0},direction=state.undo?"undo":state.redo?"redo":null;
 const focused=document.activeElement===b;
 if(dockMedia.matches&&compactRewind.matches){if(b.parentNode!==$("compact-actions"))$("compact-actions").append(b);}
 else if(b.parentNode!==$("attention-alerts").parentNode||b!==$("attention-alerts").parentNode.lastElementChild)$("attention-alerts").parentNode.append(b);
 b.hidden=!direction;b.disabled=!direction;
 const label=direction==="redo"?"ביצוע מחדש של פעולה אחרונה":"ביטול פעולה אחרונה";
 b.setAttribute("aria-label",label);b.dataset.tooltip=label+" · לחיצה ארוכה לאפשרויות";b.dataset.direction=direction??"";b.setAttribute("aria-haspopup","dialog");
 b.querySelector("path").setAttribute("d",direction==="redo"?"m15 6 5 5-5 5M20 11H10a5 5 0 0 0-5 5":"M9 6 4 11l5 5M4 11h10a5 5 0 0 1 5 5");
 if(focused){if(direction)b.focus({preventScroll:true});else $("main").focus({preventScroll:true});}
}

let precisionOrigin=null,precisionScope=null,hold=null,suppressClickUntil=0;
function precisionAllowed(){return safe()&&!document.hidden&&!busy&&!grace.active();}
function closePrecisionDialogs(restore=true){
 const origin=precisionOrigin;precisionOrigin=null;precisionScope=null;
 clearHold();let wasOpen=false;
 for(const id of ["rewind-dialog","reload-dialog"]){const d=$(id);if(d.open){wasOpen=true;cancelEnter(d);d.close();}}
 if(restore&&wasOpen&&safe()&&origin?.isConnected&&!origin.hidden)origin.focus({preventScroll:true});
}
function openRewindMenu(origin=$("rewind-quick")){
 if(!precisionAllowed()||document.querySelector("dialog[open]"))return;
 setOmni(false);closeShelf();const s=rewind.state(key);
 precisionOrigin=origin;precisionScope=key;$("rewind-menu-undo").disabled=!s.undo;$("rewind-menu-redo").disabled=!s.redo;
 const d=$("rewind-dialog");d.showModal();$("rewind-title").setAttribute("tabindex","-1");$("rewind-title").focus({preventScroll:true});motionEnter(d,"surface");feedback();
}
function openReload(origin=$("main")){
 if(!canPull())return;
 precisionOrigin=origin;precisionScope=key;
 const d=$("reload-dialog");d.showModal();$("reload-cancel").focus({preventScroll:true});motionEnter(d,"surface");feedback();
}
function validPrecision(id){return precisionAllowed()&&precisionScope===key&&$(id).open;}
for(const dir of ["undo","redo"])$("rewind-menu-"+dir).addEventListener("click",()=>{if(!validPrecision("rewind-dialog")||!rewind.state(key)[dir])return;closePrecisionDialogs(false);recover(dir);const b=$("rewind-quick");(b.hidden?$("main"):b).focus({preventScroll:true});});
$("rewind-menu-history").addEventListener("click",()=>{if(validPrecision("rewind-dialog")){closePrecisionDialogs(false);openPage("history");}});
$("rewind-close").addEventListener("click",()=>closePrecisionDialogs());
$("reload-cancel").addEventListener("click",()=>closePrecisionDialogs());
$("reload-confirm").addEventListener("click",()=>{if(!validPrecision("reload-dialog"))return;savePreviewRoute();closePrecisionDialogs(false);location.reload();});
for(const id of ["rewind-dialog","reload-dialog"])$(id).addEventListener("cancel",e=>{e.preventDefault();closePrecisionDialogs();});
const quick=$("rewind-quick");
function clearHold(){if(hold){clearTimeout(hold.timer);hold=null;}delete quick.dataset.hold;}
quick.addEventListener("pointerdown",e=>{
 if(!e.isPrimary||e.button!==0||quick.hidden||!precisionAllowed())return;
 clearHold();suppressClickUntil=0;
 const g={id:e.pointerId,x:e.clientX,y:e.clientY,scope:key,direction:quick.dataset.direction,armed:false,timer:null};hold=g;
 g.timer=setTimeout(()=>{if(hold!==g||!precisionAllowed()||key!==g.scope||quick.hidden||quick.dataset.direction!==g.direction)return;g.armed=true;quick.dataset.hold="armed";sense.emit("threshold",{userInitiated:true});},500);
 try{quick.setPointerCapture(e.pointerId);}catch{}
});
quick.addEventListener("pointermove",e=>{if(hold?.id===e.pointerId&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>10){suppressClickUntil=performance.now()+800;clearHold();}});
quick.addEventListener("pointercancel",()=>{suppressClickUntil=performance.now()+800;clearHold();});
quick.addEventListener("lostpointercapture",()=>{if(hold){suppressClickUntil=performance.now()+800;clearHold();}});
quick.addEventListener("pointerup",e=>{if(hold?.id!==e.pointerId)return;const g=hold;clearHold();if(g.armed){suppressClickUntil=performance.now()+800;if(precisionAllowed()&&key===g.scope&&quick.dataset.direction===g.direction)openRewindMenu(quick);}});
quick.addEventListener("contextmenu",e=>{e.preventDefault();if(hold)return;openRewindMenu(quick);});
quick.addEventListener("keydown",e=>{if((e.shiftKey&&e.key==="F10")||e.key==="ContextMenu"||e.key==="ArrowDown"){e.preventDefault();openRewindMenu(quick);}});
quick.addEventListener("click",e=>{if(e.detail!==0&&performance.now()<suppressClickUntil){e.preventDefault();return;}const direction=quick.dataset.direction;if(direction&&precisionAllowed()&&!document.querySelector("dialog[open]"))recover(direction);});

compactRewind.addEventListener("change",()=>{closePrecisionDialogs(false);updateRewind();});

restorePreviewRoute();
mountDock();render();
document.documentElement.dataset.boot="ready";window.dispatchEvent(new Event("palma:ready"));
if(!document.hidden)showBrand();
function renderRhythmHeading(){const h=$("rhythm-heading");if(!h)return;let svg=h.querySelector("svg"),label=h.querySelector(".palma-heading-label");if(!svg||!label){svg=icon("today");label=el("span",undefined,"palma-heading-label");h.replaceChildren(svg,label);}svg.classList.add("rhythm-display");drawCelestial(svg,currentRhythm,{size:28,variant:"display"});label.textContent=currentRhythm.title;}
function refreshRhythm(){if(document.hidden)return;const next=rhythm();if(next.period===currentRhythm.period&&next.phase===currentRhythm.phase)return;currentRhythm=next;for(const id of ["desktop-nav","mobile-nav"])renderNav(id,id==="mobile-nav"?navigation.mobile:undefined);renderRhythmHeading();}
setInterval(refreshRhythm,30000);document.addEventListener("visibilitychange",refreshRhythm);

measureAnnouncement(document);
