// @palma-gap identity.federated-login
// @palma-gap identity.email-otp
// Local synthetic entry state only; never an authentication or consent record.
export const ENTRY_PROVIDERS=Object.freeze(["Google","Apple","Microsoft","Passkey","Email OTP"]);
export const ENTRY_OUTCOMES=Object.freeze(["success","failure","unknown","cancel"]);
export function initialEntry(){return Object.freeze({step:"entry",provider:null,outcome:null,terms:false,marketing:false});}
export function entryTransition(s,event,value){
 const set=patch=>Object.freeze({...s,...patch});
 switch(event){
 case "select":return s.step==="entry"&&ENTRY_PROVIDERS.includes(value)?set({step:"step",provider:value,outcome:null}):s;
 case "simulate":
  if(s.step!=="step"||!ENTRY_OUTCOMES.includes(value))return s;
  if(value==="cancel")return initialEntry();
  if(value==="success")return set({step:"consent",outcome:null,terms:false,marketing:false});
  return set({outcome:value,terms:false,marketing:false});
 case "terms":return s.step==="consent"?set({terms:value===true}):s;
 case "marketing":return s.step==="consent"?set({marketing:value===true}):s;
 case "finish":return s.step==="consent"&&s.terms?set({step:"complete",terms:false,marketing:false}):s;
 case "back":return s.step==="consent"?set({step:"step",outcome:null,terms:false,marketing:false}):initialEntry();
 case "reset":return initialEntry();
 default:throw new TypeError("Unknown entry event");
 }
}
