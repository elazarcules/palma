// Semantic haptics, experimental Web adapter. No promise of physical vibration.
export const patterns=Object.freeze(Object.fromEntries(Object.entries({tap:[10],selection:[15],threshold:[18],snap:[24],release:[12],commit:[20],success:[18,45,24],warning:[30,70,30],error:[40,45,18,45,18],rewind:[24,45,12],replay:[12,45,24],cancel:[18],restore:[15,50,25],conflict:[25,60,20]}).map(([k,v])=>[k,Object.freeze(v)])));
const essential=new Set(["selection","commit","success","warning","error","rewind","replay","cancel","restore","conflict"]);
const verified=new Set(["success","rewind","replay","restore","cancel"]);
export function createSense({vibrate=p=>globalThis.navigator?.vibrate?.(p),now=()=>Date.now(),visible=()=>globalThis.document?.visibilityState==="visible"}={}){
 let profile="off",court=false,last=-Infinity;
 function stop(){try{vibrate(0)}catch{}}
 return Object.freeze({configure(p,c){profile=["off","essential","tactile"].includes(p)?p:"off";court=Boolean(c);if(court||profile==="off")stop();},stop,
 emit(event,{userInitiated=false,confirmed=false}={}){
 if(!Object.hasOwn(patterns,event)||!userInitiated||court||profile==="off"||!visible()||(profile==="essential"&&!essential.has(event))||(verified.has(event)&&!confirmed))return false;
 const t=now();if(t-last<100&&!verified.has(event)&&!["error","warning","conflict"].includes(event))return false;
 try{const accepted=vibrate(patterns[event]);if(accepted!==true)return false;last=t;return true;}catch{return false;}
 }});
}
