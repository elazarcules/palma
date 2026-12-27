import {navigationPreferences} from "./navigation-preferences.mjs";
import {experiencePreferences} from "./sense.mjs";
import {appearancePreferences} from "./appearance.mjs";
const validators=Object.freeze({navigation:navigationPreferences,experience:experiencePreferences,appearance:appearancePreferences,theme:v=>["system","light","dark"].includes(v)?v:"system",rail:v=>["full","compact","focus"].includes(v)?v:"full"});
const clean=value=>Object.fromEntries(Object.keys(validators).filter(k=>Object.hasOwn(value??{},k)).map(k=>[k,validators[k](value[k])]));
// This adapter is for the synthetic preview only. Production resolves actor and
// device registration server-side and stores only this allowlisted projection.
export function createPreferenceScopes({storage,actor,deviceId}){
 if(typeof actor!=="string"||!actor||typeof deviceId!=="string"||!deviceId)throw new TypeError("Preference scope required");
 const key="palma-preferences-v2:"+encodeURIComponent(actor);
 let account={},devices={};
 try{const parsed=JSON.parse(storage.getItem(key)??"null");account=clean(parsed?.account);const d=parsed?.devices?.[deviceId];devices=Object.create(null);devices[deviceId]=clean(d);}catch{devices=Object.create(null);}
 function refresh(){
  try{const parsed=JSON.parse(storage.getItem(key)??"null");if(parsed&&typeof parsed==="object"){account=clean(parsed.account);for(const [id,p] of Object.entries(parsed.devices??{})){if(typeof id==="string"&&id.length<=100)devices[id]=clean(p);}}}catch{}
 }
 function persist(){try{storage.setItem(key,JSON.stringify({account,devices}));return true;}catch{return false;}}
 function read(group){if(!Object.hasOwn(validators,group))throw new TypeError("Unknown preference group");refresh();return validators[group](devices[deviceId]?.[group]??account[group]);}
 function save(group,value,scope="device"){
  if(!Object.hasOwn(validators,group)||!["device","account"].includes(scope))throw new TypeError("Unknown preference scope");
  refresh();devices[deviceId]??={};const valid=validators[group](value);
  if(scope==="account"){account[group]=valid;delete devices[deviceId][group];}else devices[deviceId][group]=valid;
  return persist();
 }
 function resetDevice(group){if(!Object.hasOwn(validators,group))throw new TypeError("Unknown preference group");refresh();if(devices[deviceId])delete devices[deviceId][group];return persist();}
 return Object.freeze({read,save,resetDevice});
}
export function browserDeviceId(storage,generate=()=>globalThis.crypto.randomUUID()){
 const key="palma-device-v1";try{const saved=storage.getItem(key);if(typeof saved==="string"&&/^[a-zA-Z0-9-]{1,100}$/.test(saved))return saved;const id=generate();storage.setItem(key,id);return id;}catch{return generate();}
}
