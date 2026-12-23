// Ephemeral DEMO only. No OS control, real auth, or production audit.
export function createCaptureAudit({clock=()=>Date.now(),id=()=>globalThis.crypto.randomUUID()}={}){
 const scopes=new Set(["personal","firm"]),exceptions=new Map();let pending=null,events=[];
 const kinds=new Set(["capture.simulated_blocked","capture.simulated_observed","export.generated"]);
 function check(w){if(!scopes.has(w))throw Error("invalid scope");}
 function append(w,m,kind,reason){const e={id:id(),workspace:w,matter:m,kind,at:new Date(clock()).toISOString(),reason};events.unshift(e);return {...e};}
 function enable(w,reason="user"){check(w);if(exceptions.delete(w))append(w,null,"policy.enabled",reason);pending=null;}
 function enabled(w="personal"){check(w);if(exceptions.has(w)&&exceptions.get(w)<=clock())enable(w,"expired");return !exceptions.has(w);}
 function valid(t){return pending&&pending.id===t&&pending.expires>clock();}
 return Object.freeze({
  enabled,
  beginDisable(w="personal"){if(!enabled(w))return null;pending={id:id(),scope:w,expires:clock()+60000,ack:false};return pending.id;},
  acknowledge(t){if(!valid(t))return false;pending.ack=true;return true;},
  disable(t,w="personal"){if(!valid(t)||!pending.ack||pending.scope!==w)return false;exceptions.set(w,clock()+15*60000);pending=null;append(w,null,"policy.disabled","user");return true;},
  cancelDisable(){pending=null;},enable(w="personal",reason="user"){enable(w,reason);},
  record(workspace,matter,kind){check(workspace);if(typeof matter!=="string"||!matter||!kinds.has(kind))throw Error("invalid demo event");return append(workspace,matter,kind,null);},
  list(w,m){return events.filter(x=>x.workspace===w&&x.matter===m).map(x=>({...x}));},
  policyHistory(w){enabled(w);return events.filter(x=>x.workspace===w&&x.matter===null).map(x=>({...x}));},
  reset(w){check(w);exceptions.delete(w);events=events.filter(x=>x.workspace!==w);pending=null;}
 });
}
