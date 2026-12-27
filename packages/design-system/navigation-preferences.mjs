// Device-only presentation preferences; never store matter, person, query or transaction data.
export const NAV_LABELS=Object.freeze({today:"היום",inbox:"נכנס",matters:"תיקים",docs:"מסמכים",tasks:"משימות",people:"אנשים",time:"זמן",finance:"כספים",tools:"כלים",sheilta:"שאילתא",worktime:"מדידת זמן",create:"תיק חדש",settings:"הגדרות",help:"הדרכה",history:"היסטוריית פעולות",welcome:"הרשמה והתחברות"});
export const NAV_CHOICES=Object.freeze(["today","inbox","matters","docs","tasks","people","time","finance","sheilta","worktime","tools"]);
const defaults=Object.freeze({mobile:Object.freeze(["today","inbox","matters","people","tools"]),shortcuts:Object.freeze(["create","worktime","finance","sheilta","docs","tasks","time","settings"]),tools:Object.freeze(["sheilta","docs","time","finance","inbox","tasks","help","settings","history","welcome"])});
function unique(value,allowed){return Array.isArray(value)?[...new Set(value.filter(x=>typeof x==="string"&&allowed.includes(x)))]:[];}
function fullOrder(value,allowed){const ids=unique(value,allowed);return [...ids,...allowed.filter(x=>!ids.includes(x))];}
export function navigationPreferences(input){
 const data=input&&typeof input==="object"?input:{};
 const requested=unique(data.mobile,NAV_CHOICES);
 const mobile=(requested.length?requested:[...defaults.mobile]).slice(0,5);
 if(!mobile.includes("tools")){if(mobile.length===5)mobile.pop();mobile.push("tools");}
 if(mobile.length!==5){const wanted=defaults.mobile.filter(x=>!mobile.includes(x));for(const id of [...wanted,...NAV_CHOICES]){if(mobile.length===5)break;if(!mobile.includes(id))mobile.push(id);}}
 return {mobile:Array.isArray(data.mobile)?mobile:[...defaults.mobile],shortcuts:fullOrder(data.shortcuts,defaults.shortcuts),tools:fullOrder(data.tools,defaults.tools)};
}
export function replaceMobileSlot(input,index,id){
 const prefs=navigationPreferences(input);if(!Number.isInteger(index)||index<0||index>=prefs.mobile.length||!NAV_CHOICES.includes(id))return prefs;
 const other=prefs.mobile.indexOf(id),old=prefs.mobile[index];
 if(other>=0)[prefs.mobile[index],prefs.mobile[other]]=[prefs.mobile[other],old];
 else if(old!=="tools")prefs.mobile[index]=id;
 return prefs;
}
export function moveNavigationItem(input,group,id,delta){
 const prefs=navigationPreferences(input);if(!["mobile","shortcuts","tools"].includes(group)||![-1,1].includes(delta))return prefs;
 const list=prefs[group],from=list.indexOf(id),to=from+delta;if(from>=0&&to>=0&&to<list.length)[list[from],list[to]]=[list[to],list[from]];
 return prefs;
}
