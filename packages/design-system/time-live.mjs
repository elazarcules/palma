// PT-B.2: platform-independent server projection. Never a second authoritative clock.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const FRESH_MS=30000;
export function timeProjection(raw,received=performance.now()){
 if(!raw||!["idle","blocked","unavailable","running","paused"].includes(raw.state)||!Number.isSafeInteger(raw.revision)||raw.revision<0||!Number.isFinite(received))throw Error("Invalid snapshot");
 const server=Date.parse(raw.server_now);if(!Number.isFinite(server))throw Error("Invalid server clock");
 const active=raw.state==="running"||raw.state==="paused";
 if(!active){if(raw.session!=null||raw.anchor!=null||raw.accumulated_ms!=null)throw Error("Unexpected private fields");return Object.freeze({state:raw.state,revision:raw.revision,received,baseMs:0,session:null});}
 if(typeof raw.session!=="string"||!uuid.test(raw.session)||!Number.isSafeInteger(raw.accumulated_ms)||raw.accumulated_ms<0)throw Error("Invalid session");
 const anchor=raw.state==="running"?Date.parse(raw.anchor):null;
 if(raw.state==="running"&&(!Number.isFinite(anchor)||anchor>server)||raw.state==="paused"&&raw.anchor!==null)throw Error("Invalid anchor");
 const baseMs=raw.accumulated_ms+(anchor===null?0:server-anchor);
 if(!Number.isSafeInteger(baseMs))throw Error("Invalid duration");
 return Object.freeze({state:raw.state,revision:raw.revision,session:raw.session,baseMs,received});
}
export function timeDisplay(p,now=performance.now()){
 if(!p||!Number.isFinite(now)||now<p.received||now-p.received>=FRESH_MS||p.state==="unavailable")return {state:"stale",ms:null};
 return {state:p.state,ms:p.state==="running"?Math.floor(p.baseMs+now-p.received):p.state==="paused"?p.baseMs:p.state==="idle"?0:null};
}
export function timeCommand(p,command,operation,now=performance.now()){
 const state=timeDisplay(p,now).state;
 if(!uuid.test(operation??"")||!({idle:["start"],running:["pause","finish"],paused:["resume","finish"]}[state]??[]).includes(command))throw Error("Unavailable command");
 return Object.freeze({session:p.session,revision:p.revision,operation,command});
}
export function timeReceipt(r,c){
 if(r?.status==="conflict"||r?.status==="clock_unavailable")return r.status;
 const state={start:"running",pause:"paused",resume:"running",finish:"stopped"}[c.command];
 if(r?.status!=="committed"||r.operation!==c.operation||r.revision!==c.revision+1||r.state!==state||!uuid.test(r.session??"")||(c.session!==null&&r.session!==c.session)||!Number.isSafeInteger(r.accumulated_ms)||r.accumulated_ms<0||typeof r.replayed!=="boolean")throw Error("Unknown acknowledgement");
 if(r.draft!==(state==="stopped"&&r.accumulated_ms>0?r.session:null))throw Error("Invalid draft");
 return "committed";
}
