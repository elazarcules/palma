// Local demo only. Production actions require server-authorized compensations.
export const ACTIONS=Object.freeze({ "task.complete":Object.freeze({reversibility:"compensating",undo:true,redo:true,grace:true,defaultGraceMs:0,review:true,audit:true}), "share.revoke":Object.freeze({undo:false,redo:false,grace:false,review:true,audit:true}),"document.compare":Object.freeze({undo:false,redo:false,grace:false,review:true,audit:true}) });
export function createRewind({apply,now=()=>Date.now(),max=50}){
 const stacks=new Map();const stack=scope=>{if(!stacks.has(scope))stacks.set(scope,{undo:[],redo:[]});return stacks.get(scope)};
 return Object.freeze({record(scope,id){const s=stack(scope);s.undo.push(id);if(s.undo.length>max)s.undo.shift();s.redo.length=0;},state(scope){const s=stack(scope);return {undo:s.undo.length,redo:s.redo.length};},clear(scope){stacks.delete(scope);},change(scope,direction){if(!["undo","redo"].includes(direction))return false;const s=stack(scope),src=s[direction],dst=s[direction==="undo"?"redo":"undo"];const id=src.at(-1);if(!id||apply(scope,id,direction==="redo")!==true)return false;src.pop();dst.push(id);return true;}});
}
// A single pending synthetic action. Context boundary cancels it; no persistent queue.
export function createGrace({now=()=>Date.now(),schedule=(f,t)=>setTimeout(f,t),unschedule=id=>clearTimeout(id),onChange=()=>{}}={}){
 let pending=null,timer=null;
 const clear=()=>{if(timer!==null)unschedule(timer);timer=null;const old=pending;pending=null;return old};
 const cancel=()=>{if(!pending)return false;clear();onChange(null);return true};
 function execute(){if(!pending)return false;const p=clear();onChange(null);if(!p.guard())return false;p.run();return true;}
 return Object.freeze({start({ms,guard,run}){if(pending||![3000,5000,10000,20000,30000,60000,null].includes(ms)||!guard())return false;pending={deadline:ms===null?null:now()+ms,guard,run};if(ms!==null){const token=pending;timer=schedule(()=>{if(pending===token)execute();},ms);}onChange(pending.deadline);return true;},cancel,execute,active:()=>pending!==null,remaining:()=>pending?.deadline==null?null:Math.max(0,pending.deadline-now())});
}
