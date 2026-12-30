// node workers/rates/run.mjs --check   reads the live sources and stores nothing.
// node workers/rates/run.mjs           stores to the disposable LOCAL Supabase stack only.
import {FEEDS} from "./sources.mjs";
import {collect,read,rpc} from "./fetch.mjs";
let failed=false;
if(process.argv.includes("--check")){
 for(const feed of FEEDS){
  try{
   const {items}=await read(feed);
   for(const s of new Set(items.map(i=>i.series))){
    const own=items.filter(i=>i.series===s).sort((a,b)=>a.date<b.date?-1:1),last=own.at(-1);
    console.log(`ok ${feed.id} ${s} periods=${own.length} latest=${last.date} value=${last.value}`);
   }
  }catch(e){failed=true;console.log(`FAILED ${feed.id} ${e.code??"unreadable"}`);}
 }
}else{
 const key=process.env.PALMA_LOCAL_SERVICE_ROLE_KEY;
 if(!key)throw Error("PALMA_LOCAL_SERVICE_ROLE_KEY is required");
 for(const r of await collect(rpc("http://127.0.0.1:54321",key))){failed||=!r.ok;console.log(JSON.stringify(r));}
}
process.exitCode=failed?1:0;
