// Shared exact helpers. Money is whole agorot; no floating point reaches a result.
export const ENGINE="palma.calculators.v1";
export const MAX_AGOROT=1_000_000_000_000_00;
export const isAgorot=v=>Number.isSafeInteger(v)&&v>=0&&v<=MAX_AGOROT;
export const isId=v=>typeof v==="string"&&/^[a-zA-Z0-9_.-]{1,80}$/.test(v);
export const DAY=86400000;
// Calendar dates only: no time of day and no time zone.
export function parseDay(v){
 if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return null;
 const t=Date.parse(`${v}T00:00:00Z`);
 return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===v?t/DAY:null;
}
export const formatDay=n=>new Date(n*DAY).toISOString().slice(0,10);
export const fail=(reason,at=null)=>Object.freeze({ok:false,engine:ENGINE,reason,at});
export function freeze(v){
 if(v&&typeof v==="object"&&!Object.isFrozen(v)){Object.values(v).forEach(freeze);Object.freeze(v);}
 return v;
}
