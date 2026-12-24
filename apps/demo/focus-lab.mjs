import {mountFinanceComposer} from "./packages/design-system/finance-composer.mjs";
import {parseDemoAgorot} from "./packages/design-system/finance-draft.mjs";
const $=id=>document.getElementById(id),root=document.documentElement,host=$("composer-host");
let composer=null,trial=null,results=[],latest=null,observer=null;
root.dataset.motion="reduce";root.dataset.theme="light";root.dataset.focusVariant="a";
function render(){ $("results").textContent=JSON.stringify(results,null,2);$("rating").disabled=!latest;$("rating").value=latest?.focusRating??"";}
function record(outcome){if(!trial)return;const t=trial;trial=null;latest={variant:t.variant,viewport:t.viewport,theme:t.theme,outcome,elapsedMs:Math.round(performance.now()-t.start),clicks:t.clicks,inputEvents:t.edits,correctAmount:outcome==="review"?t.correct:null,focusRating:null};results.push(latest);$("lab-status").textContent=outcome==="review"?"המשימה הסתיימה בהגעה לסקירה. סגור את הטופס ודרג את תחושת המיקוד.":"המשימה בוטלה לפני סקירה.";render();}
host.addEventListener("input",()=>{if(trial)trial.edits++;});
host.addEventListener("click",e=>{
 if(!trial||!e.target.closest("button"))return;trial.clicks++;
 const content=host.querySelector(".palma-action-content"),input=content?.querySelector("input");
 if(content?.dataset.stage==="draft"&&input)trial.correct=parseDemoAgorot(input.value)===240000;
 queueMicrotask(()=>{if(trial&&host.querySelector(".palma-action-content")?.dataset.stage==="review")record("review");});
},true);
$("variant").addEventListener("change",()=>{root.dataset.focusVariant=$("variant").value;});
$("lab-theme").addEventListener("change",()=>{root.dataset.theme=$("lab-theme").value;});
$("begin").addEventListener("click",()=>{
 if(trial||host.querySelector("dialog[open]"))return;
 observer?.disconnect();composer?.destroy();composer=mountFinanceComposer(host);
 root.dataset.focusVariant=$("variant").value;latest=null;render();
 const next={variant:root.dataset.focusVariant,viewport:innerWidth,theme:root.dataset.theme,start:performance.now(),clicks:0,edits:0,correct:false};
 if(!composer.open("הכנת חשבונית",$("begin")))return;
 trial=next;const dialog=host.querySelector("dialog");dialog.addEventListener("close",()=>record("cancel"),{once:true});
 // Body is modal-inert; controls cannot change the variant mid-trial.
 $("lab-status").textContent="משימה פעילה";
});
$("rating").addEventListener("change",()=>{if(latest){latest.focusRating=$("rating").value?Number($("rating").value):null;render();}});
$("clear-results").addEventListener("click",()=>{results=[];latest=null;render();});
render();
