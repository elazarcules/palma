// Ephemeral DEMO state. Not an OS capture control or an authentication boundary.
export function createCaptureAudit({clock=()=>Date.now(),id=()=>globalThis.crypto.randomUUID()}={}){
 let on=true,pending=null,events=[];
 const kinds=new Set(["capture.simulated_blocked","capture.simulated_observed","export.generated"]);
 function valid(t){return pending&&pending.id===t&&pending.expires>clock();}
 return Object.freeze({
  enabled:()=>on,
  beginDisable(){if(!on)return null;pending={id:id(),expires:clock()+60000,ack:false};return pending.id;},
  acknowledge(t){if(!valid(t))return false;pending.ack=true;return true;},
  disable(t){if(!valid(t)||!pending.ack)return false;on=false;pending=null;return true;},
  cancelDisable(){pending=null;},
  enable(){on=true;pending=null;},
  record(workspace,matter,kind){
   if(!["personal","firm"].includes(workspace)||typeof matter!=="string"||!matter||!kinds.has(kind))throw Error("invalid demo event");
   const e={id:id(),workspace,matter,kind,at:new Date(clock()).toISOString()};events.unshift(e);return {...e};
  },
  list(workspace,matter){return events.filter(x=>x.workspace===workspace&&x.matter===matter).map(x=>({...x}));},
  reset(workspace){events=events.filter(x=>x.workspace!==workspace);pending=null;}
 });
}
