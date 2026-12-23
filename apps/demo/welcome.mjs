const $=id=>document.getElementById(id);
const sections=["entry","step","consent","complete"];
let provider=null;
function resetConsent(){$("terms").checked=false;$("marketing").checked=false;$("finish").disabled=true;}
function show(id,focus){for(const s of sections)$(s).hidden=s!==id;if(focus)$(focus).focus();}
function select(p){provider=p;resetConsent();$("step-title").textContent=p==="Email OTP"?"קוד חד־פעמי":p==="Passkey"?"אימות באמצעות המכשיר":"המשך עם "+p;$("step-detail").textContent=p==="Email OTP"?"במוצר הפעיל יישלח קוד לכתובת המאומתת.":p==="Passkey"?"במוצר הפעיל ייפתח חלון האימות של מערכת ההפעלה.":"במוצר הפעיל ייפתח מנגנון ההתחברות הרשמי של הספק. זו אינה התחברות אמיתית.";$("otp-panel").hidden=p!=="Email OTP";show("step","step-title");}
for(const button of document.querySelectorAll("[data-provider]"))button.addEventListener("click",()=>select(button.dataset.provider));
$("email-entry").addEventListener("click",()=>select("Email OTP"));
$("back-entry").addEventListener("click",()=>{provider=null;resetConsent();show("entry");document.querySelector("[data-provider]").focus();});
$("simulate").addEventListener("click",()=>{if(!provider)return;show("consent","consent-title");});
$("terms").addEventListener("change",()=>{$("finish").disabled=!$("terms").checked;});
$("finish").addEventListener("click",()=>{if(!$("terms").checked)return;resetConsent();show("complete","complete-title");});
$("back-consent").addEventListener("click",()=>{resetConsent();show("step","step-title");});
$("restart").addEventListener("click",()=>{provider=null;resetConsent();show("entry");document.querySelector("[data-provider]").focus();});
addEventListener("pageshow",e=>{if(e.persisted){provider=null;resetConsent();show("entry");}});
