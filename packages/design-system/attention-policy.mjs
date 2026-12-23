// Presentation policy only: never authorizes access or a professional action.
// Callers supply normalized events after scope/authorization checks. A4 is not
// available to client claims, synthetic data, model confidence or inferred urgency.
const registry=Object.freeze({
 "audit.recorded":0,"document.processed":0,"capture.reported":1,
 "task.pending":2,"inbox.pending":2,"review.pending":2,"review.source_changed":2,
 "review.decision":3,"share.confirmation":3,"export.confirmation":3,
 "security.material":4,"deadline.verified_imminent":4
});
const levels=Object.freeze(["history","inline","queue","decision","interrupt"]);
export function attentionRoute(event,context){
 if(!context||context.authorized!==true||typeof context.workspace!=="string"||!context.workspace||
 !event||event.workspace!==context.workspace||!Object.hasOwn(registry,event.kind))
 return Object.freeze({level:null,channel:"none",sound:false,reveal:false,blocking:false});
 let level=registry[event.kind];
 if(level===1&&context.inContext!==true)level=2;
 if(level===3&&context.initiated!==true)level=2;
 if(level===4&&(event.assurance!=="trusted_server"||event.confirmed!==true||event.synthetic!==false))level=2;
 // Focus suppresses optional interruptions, not material incidents or an explicitly initiated gate.
 if(context.focus===true&&level===1)level=2;
 return Object.freeze({level,channel:levels[level],sound:false,reveal:context.protected!==true,blocking:level===3||level===4});
}
export function queueEvents(events,context){
 if(!Array.isArray(events))return [];
 const seen=new Set(),out=[];
 for(const event of events){
  if(!event||typeof event.id!=="string"||!event.id)continue;
  const route=attentionRoute(event,context);
  if(route.channel!=="queue"||!route.reveal||seen.has(event.id))continue;
  seen.add(event.id);out.push(event);
 }
 return out;
}
