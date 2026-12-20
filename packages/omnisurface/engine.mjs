import {registry,capability} from "./registry.mjs";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const kinds=new Set(["matter","resource","task","version"]);
const modes=new Set(["normal","public","protected"]);
const normal=s=>s.normalize("NFKC").replace(/[\u0591-\u05c7\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu,"").toLowerCase().trim().replace(/\s+/gu," ");
const active=c=>c&&c.locked===false&&modes.has(c.mode)&&UUID.test(c.workspace??"");
const privateSurface=c=>active(c)&&c.mode==="normal";
function selection(context){
 if(!privateSurface(context)||!Array.isArray(context.selection)||context.selection.length>2)return [];
 const ids=new Set();
 const out=[];
 for(const s of context.selection){
  if(!s||!kinds.has(s.kind)||!UUID.test(s.id??"")||s.workspace!==context.workspace||ids.has(s.id.toLowerCase()))return [];
  ids.add(s.id.toLowerCase());out.push({kind:s.kind,id:s.id.toLowerCase()});
 }
 return out;
}
function fits(c,sel){return c.selection.length===sel.length&&c.selection.every((k,i)=>k===sel[i].kind);}
function score(c,q){
 let best=0;
 for(const a of [c.label,...c.aliases]){
  const n=normal(a);
  if(q===n)best=Math.max(best,100);
  else if(n.startsWith(q))best=Math.max(best,80);
  else if(q.includes(n)&&n.length>=3)best=Math.max(best,60);
  else if(n.includes(q)&&q.length>=2)best=Math.max(best,35);
 }
 return best;
}
// Discovery never executes an action, invents an entity, or expands access.
// Context is a UI hint, not an authorization assertion.
export function discover(query,context){
 if(!active(context)||typeof query!=="string"||query.length>256)return [];
 const q=normal(query),sel=selection(context);
 return registry.map(c=>({c,rank:q?score(c,q):(fits(c,sel)&&sel.length?50:0)}))
 .filter(x=>q?x.rank>0:(x.rank>0||["office.today","matter.list","document.capture","task.list","help.open"].includes(x.c.id)))
 .sort((a,b)=>b.rank-a.rank||a.c.id.localeCompare(b.c.id))
 .slice(0,8).map(({c})=>({id:c.id,label:c.label,renderer:c.renderer,mode:c.mode,
  selectionReady:privateSurface(context)&&fits(c,sel)}));
}
export function propose(id,context){
 const c=capability(id);
 if(!c||!active(context))return {type:"blocked"};
 if(!privateSurface(context))return c.mode==="navigate"&&c.selection.length===0?
  {type:"navigate",route:c.route,renderer:c.renderer}:{type:"blocked"};
 const sel=selection(context);
 if(c.selection.length&&!fits(c,sel))return {type:"select",route:c.route,renderer:c.renderer,required:[...c.selection]};
 if(c.mode==="step-up-route")return {type:"step-up-route",route:c.route,renderer:c.renderer,selection:sel};
 if(c.mode==="review"){
  const params=c.id==="document.compare"?{p_workspace:context.workspace.toLowerCase(),p_old:sel[0].id,p_new:sel[1].id}:
   {p_workspace:context.workspace.toLowerCase(),p_resource:sel[0].id};
  return {type:"review",capability:c.id,renderer:c.renderer,workspace:context.workspace.toLowerCase(),params};
 }
 return {type:"navigate",route:c.route,renderer:c.renderer,selection:sel};
}
// Only two exact authenticated-user RPCs. Review is UI friction, not a server
// authorization credential. The DB must independently authorize every call.
export async function executeReviewed({id,context,review,confirmed},rpc){
 if(confirmed!==true||typeof rpc!=="function")return {status:"blocked"};
 const expected=propose(id,context);
 if(expected.type!=="review"||!review||review.capability!==id||review.workspace!==expected.workspace||
  !review.params||Object.keys(review.params).length!==Object.keys(expected.params).length||
  Object.entries(expected.params).some(([k,v])=>review.params[k]!==v))return {status:"blocked"};
 const name=id==="document.compare"?"palma_request_comparison_in_workspace":id==="task.complete"?"palma_complete_task":null;
 if(!name)return {status:"blocked"};
 // No arbitrary method or parameter forwarding, no service-role client.
 const value=await rpc(name,expected.params);
 if(id==="document.compare"&&!UUID.test(value??""))throw new Error("Unexpected comparison response");
 if(id==="task.complete"&&typeof value!=="boolean")throw new Error("Unexpected task response");
 return {status:"accepted",value};
}
export async function search(query,context,rpc){
 if(!privateSurface(context)||typeof query!=="string"||query.length>120||query.trim().length<2)return [];
 const data=await rpc("palma_search_workspace",{p_workspace:context.workspace,p_query:query.trim()});
 if(!Array.isArray(data)||data.length>20)throw new Error("Unexpected search response");
 return data.map(x=>{
  if(!x||!UUID.test(x.id??"")||!["matter","document","task"].includes(x.kind)||typeof x.label!=="string")throw new Error("Unexpected search item");
  return {id:x.id,kind:x.kind,label:x.label};
 });
}
