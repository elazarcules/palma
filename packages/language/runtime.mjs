import {catalogs} from "./catalogs.mjs";

export const languages = Object.freeze({
 he:Object.freeze({locale:"he-IL",dir:"rtl",label:"עברית",initialRelease:true}),
 en:Object.freeze({locale:"en-IL",dir:"ltr",label:"English",initialRelease:true}),
 ar:Object.freeze({locale:"ar-IL",dir:"rtl",label:"العربية",initialRelease:false})
});
const owns=(o,k)=>Object.hasOwn(o,k);
export function resolveLanguage({account,device,workspace}={}) {
 // After authentication account/workspace wins; device is a pre-login hint.
 return [account,workspace,device,"he"].find(x=>typeof x==="string"&&owns(languages,x)&&languages[x].initialRelease);
}
const tokens=s=>[...s.matchAll(/\{([a-z][a-z0-9_]*)\}/gi)].map(m=>m[1]);
function entry(lang,key,count){
 if(!owns(catalogs[lang],key))return undefined;
 const value=catalogs[lang][key];
 if(typeof value==="string")return value;
 if(!Number.isSafeInteger(count)||count<0)throw new TypeError("A nonnegative integer count is required");
 return value[new Intl.PluralRules(languages[lang].locale).select(count)]??value.other;
}
export function translate(lang,key,params={},onFallback=()=>{}){
 if(!owns(languages,lang))throw new RangeError("Unsupported language");
 if(typeof key!=="string"||!owns(catalogs.he,key))throw new RangeError("Unknown message key");
 let used=lang,pattern=entry(lang,key,params.count);
 if(pattern===undefined){used="he";pattern=entry(used,key,params.count);onFallback({language:lang,key});}
 const fmt=new Intl.NumberFormat(languages[used].locale);
 const text=pattern.replace(/\{([a-z][a-z0-9_]*)\}/gi,(_,name)=>{
  if(!owns(params,name)||!["string","number"].includes(typeof params[name])||(typeof params[name]==="number"&&!Number.isFinite(params[name])))throw new TypeError("Invalid message parameter");
  // Isolate inserted values in mixed-direction text. Render result as text, never HTML.
  return "\u2068"+(typeof params[name]==="number"?fmt.format(params[name]):params[name])+"\u2069";
 });
 return Object.freeze({text,lang:used,dir:languages[used].dir});
}
export function catalogErrors(){
 const errors=[];
 for(const [lang,meta] of Object.entries(languages)){
  if(!meta.initialRelease)continue;
  for(const [key,source] of Object.entries(catalogs.he)){
   if(!owns(catalogs[lang],key)){errors.push(lang+":"+key+":missing");continue;}
   const actual=catalogs[lang][key];
   if(typeof source!==typeof actual){errors.push(lang+":"+key+":type");continue;}
   if(typeof source==="string"){
    if(JSON.stringify([...new Set(tokens(source))].sort())!==JSON.stringify([...new Set(tokens(actual))].sort()))errors.push(lang+":"+key+":params");
   }else{
    if(typeof actual.other!=="string")errors.push(lang+":"+key+":other");
    for(const value of Object.values(actual))if(typeof value!=="string"||tokens(value).some(t=>t!=="count"))errors.push(lang+":"+key+":params");
   }
  }
  for(const key of Object.keys(catalogs[lang]))if(!owns(catalogs.he,key))errors.push(lang+":"+key+":unknown");
 }
 return errors;
}
// Date-only civil value: no timezone conversion or Date.parse normalization.
export function legalDate(iso){
 const m=typeof iso==="string"&&/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
 if(!m)throw new RangeError("Expected ISO civil date");
 const y=Number(m[1]),month=Number(m[2]),d=Number(m[3]);
 const leap=y%4===0&&(y%100!==0||y%400===0);
 const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
 if(y===0||month<1||month>12||d<1||d>days[month-1])throw new RangeError("Invalid civil date");
 return m[3]+"."+m[2]+"."+m[1];
}
export function localDateTime(lang,instant,{timeZone}={}){
 if(!owns(languages,lang)||typeof timeZone!=="string"||!timeZone)throw new RangeError("Language and time zone required");
 const date=instant instanceof Date?instant:new Date(instant);
 if(!Number.isFinite(date.getTime()))throw new RangeError("Invalid instant");
 return new Intl.DateTimeFormat(languages[lang].locale,{dateStyle:"short",timeStyle:"short",timeZone,hourCycle:"h23"}).format(date);
}
