// Ephemeral client interaction state. Never an authorization source.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const kinds=new Set(["matter","resource","task","version"]);
const modes=new Set(["normal","public","protected"]);
const id=x=>typeof x==="string"&&UUID.test(x);
export function createContext({actor,session,workspace}){
 if(![actor,session,workspace].every(id))throw Error("Invalid context");
 let state={actor,session,workspace,mode:"normal",locked:false,selection:[],query:"",review:null};
 let generation=0;
 const reset=patch=>{generation++;state={...state,...patch,selection:[],query:"",review:null};};
 const snapshot=()=>structuredClone(state);
 return Object.freeze({
  snapshot,
  switchWorkspace(w){if(!id(w))throw Error("Invalid workspace");reset({workspace:w});},
  switchIdentity(a,s,w){if(![a,s,w].every(id))throw Error("Invalid identity");reset({actor:a,session:s,workspace:w,locked:true});},
  setMode(mode){if(!modes.has(mode))throw Error("Invalid mode");reset({mode});},
  lock(){reset({locked:true});},
  // Local demo only: real shell must verify session/device before unlocking.
  unlockDemo(){reset({locked:false});},
  invalidate(){reset({});},
  setQuery(q){if(state.locked||state.mode!=="normal")return false;if(typeof q!=="string"||q.length>120)return false;generation++;state={...state,query:q,review:null};return true;},
  setSelection(items){
   if(state.locked||state.mode!=="normal"||!Array.isArray(items)||items.length>2)return false;
   if(items.some(x=>!x||!kinds.has(x.kind)||!id(x.id)||x.workspace!==state.workspace)||new Set(items.map(x=>x.id.toLowerCase())).size!==items.length)return false;
   generation++;state={...state,selection:items.map(x=>({id:x.id,kind:x.kind,workspace:x.workspace})),review:null};return true;
  },
  setReview(value){if(state.locked||state.mode!=="normal"||!value||value.type!=="review"||value.workspace!==state.workspace)return false;state={...state,review:structuredClone(value)};return true;},
  ticket(){return generation;},
  accepts(ticket){return ticket===generation&&!state.locked&&state.mode==="normal";}
 });
}
