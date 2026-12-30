import {createHash,randomUUID} from "node:crypto";
import {setTimeout as sleep} from "node:timers/promises";
import {FEEDS,SourceError} from "./sources.mjs";
const LIMIT=1_000_000;
const stop=code=>{throw new SourceError(code);};
async function once(feed,url,get){
 let r;
 try{r=await get(url,{redirect:"error",signal:AbortSignal.timeout(30000),headers:{Accept:feed.type,"User-Agent":"palma-rates"}});}
 catch(e){stop(e?.name==="TimeoutError"?"timeout":"network");}
 if(r.status!==200){await r.body?.cancel();stop(`http-${r.status}`);}
 if(!(r.headers.get("content-type")??"").toLowerCase().startsWith(feed.type)){await r.body?.cancel();stop("unexpected-type");}
 const parts=[];let size=0;
 try{for await(const c of r.body){size+=c.length;if(size>LIMIT)stop("too-large");parts.push(c);}}
 catch(e){if(e instanceof SourceError)throw e;stop(e?.name==="TimeoutError"?"timeout":"network");}
 return Buffer.concat(parts);
}
const temporary=c=>["timeout","network","http-408","http-429"].includes(c)||/^http-5/.test(c);
// Retries only temporary faults. A changed shape is reported at once.
export async function read(feed,{now=new Date(),get=fetch,attempts=3,wait=2000}={}){
 for(let n=1;;n++){
  try{
   const raw=await once(feed,feed.url(now),get);
   return{sha256:createHash("sha256").update(raw).digest("hex"),items:feed.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw))};
  }catch(e){
   const code=e instanceof SourceError?e.code:"unreadable";
   if(n>=attempts||!temporary(code))throw new SourceError(code);
   await sleep(wait*n);
  }
 }
}
// One feed never stops the others. Errors are short codes; no response body is logged.
export async function collect(send,options={}){
 const report=[];
 for(const feed of options.feeds??FEEDS){
  const request=randomUUID();
  try{
   const batch=await read(feed,options);
   report.push({feed:feed.id,ok:true,...await send("palma_calc_rates_ingest",{p_feed:feed.id,p_request:request,p_sha256:batch.sha256,p_items:batch.items})});
  }catch(e){
   const code=e instanceof SourceError?e.code:"unreadable";
   try{await send("palma_calc_rates_failed",{p_feed:feed.id,p_request:request,p_code:code});report.push({feed:feed.id,ok:false,code});}
   catch{report.push({feed:feed.id,ok:false,code,unrecorded:true});}
  }
 }
 return report;
}
// The same request ID is used for a retry, so a lost answer cannot create a second run.
export function rpc(origin,key,get=fetch){
 const u=new URL(origin);
 if(u.protocol!=="http:"||!["127.0.0.1","localhost"].includes(u.hostname))throw Error("Local development only");
 return async(name,body)=>{
  for(let n=1;;n++){
   let r;
   try{r=await get(new URL(`/rest/v1/rpc/${name}`,u),{method:"POST",signal:AbortSignal.timeout(15000),headers:{apikey:key,Authorization:`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify(body)});}
   catch{if(n<2)continue;stop("database-unreachable");}
   if(r.ok)return r.status===204?{}:await r.json();
   await r.body?.cancel();
   if(r.status>=500&&n<2)continue;
   stop("database-refused");
  }
 };
}
