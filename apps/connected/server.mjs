// Local-only connected preview. No service-role key, no production configuration.
import http from "node:http";
import {randomBytes} from "node:crypto";
import {readFile} from "node:fs/promises";
const PORT=4174, HOST="127.0.0.1", ORIGIN="http://"+HOST+":"+PORT;
const BASE="http://127.0.0.1:54321";
const KEY=process.env.PALMA_LOCAL_ANON_KEY;
if(!KEY||KEY.length>8192)throw Error("Set PALMA_LOCAL_ANON_KEY from local Supabase status");
const files=new Map([
 ["/",["index.html","text/html; charset=utf-8"]],
 ["/app.mjs",["app.mjs","text/javascript; charset=utf-8"]],
 ["/style.css",["../demo/style.css","text/css; charset=utf-8"]],
 ...["tokens.css","components.css","mark-24.svg","mark-32.svg","favicon.svg"].map(p=>["/packages/design-system/"+p,["../../packages/design-system/"+p,p.endsWith(".css")?"text/css; charset=utf-8":"image/svg+xml"]]),
 ["/packages/omnisurface/engine.mjs",["../../packages/omnisurface/engine.mjs","text/javascript; charset=utf-8"]],
 ["/packages/omnisurface/registry.mjs",["../../packages/omnisurface/registry.mjs","text/javascript; charset=utf-8"]],
 ["/packages/omnisurface/context.mjs",["../../packages/omnisurface/context.mjs","text/javascript; charset=utf-8"]]
]);
const sessions=new Map(),attempts=[];
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
class HttpError extends Error{constructor(status){super("Request rejected");this.status=status;}}
const fail=status=>{throw new HttpError(status);};
function uuid(v){if(typeof v!=="string"||!UUID.test(v))fail(400);return v.toLowerCase();}
function text(v,n){if(typeof v!=="string"||!v.trim()||v.length>n)fail(400);return v.trim();}
function headers(res){res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Frame-Options","DENY");res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'");}
function reply(res,status,data){res.writeHead(status,{"Content-Type":"application/json; charset=utf-8"});res.end(JSON.stringify(data));}
function cookie(req){return (req.headers.cookie??"").split(";").map(x=>x.trim()).find(x=>/^palma_local=[0-9a-f]{64}$/.test(x))?.slice(12);}
function setCookie(res,id){res.setHeader("Set-Cookie","palma_local="+id+"; HttpOnly; SameSite=Strict; Path=/; Max-Age="+(id?1800:0));}
function prune(){const now=Date.now();for(const [id,s] of sessions)if(s.expires<=now)sessions.delete(id);while(attempts.length&&attempts[0]<now-60000)attempts.shift();}
async function body(req){if(!(req.headers["content-type"]??"").startsWith("application/json"))fail(415);let chunks=[],n=0;for await(const chunk of req){n+=chunk.length;if(n>8192)fail(413);chunks.push(chunk);}try{const v=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(!v||typeof v!=="object"||Array.isArray(v))fail(400);return v;}catch{fail(400);}}
async function upstream(path,{token,method="GET",payload}={}){
 let r;
 try{r=await fetch(BASE+path,{method,headers:{apikey:KEY,Authorization:"Bearer "+(token??KEY),"Content-Type":"application/json"},body:payload===undefined?undefined:JSON.stringify(payload),redirect:"error",signal:AbortSignal.timeout(12000)});}catch{fail(502);}
 if(!r.ok){if(r.status===401||r.status===403)fail(r.status);if(r.status===400||r.status===409||r.status===422)fail(400);if(r.status===429)fail(429);fail(502);}
 if(r.status===204)return null;
 // Bounded read rather than buffering arbitrary upstream output.
 const reader=r.body?.getReader();if(!reader)return null;
 let chunks=[],n=0;
 for(;;){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>2*1024*1024){await reader.cancel();fail(502);}chunks.push(Buffer.from(value));}
 try{return JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{fail(502);}
}
const rpc=(s,name,payload)=>upstream("/rest/v1/rpc/"+name,{token:s.token,method:"POST",payload});
const query=(s,table,params)=>upstream("/rest/v1/"+table+"?"+new URLSearchParams(params),{token:s.token});
async function dispatch(req,res,p,d){
 prune();const sid=cookie(req);
 if(p==="/api/login"){
  if(attempts.length>=30||sessions.size>=100)fail(429);attempts.push(Date.now());
  const email=text(d.email,254);
  if(typeof d.password!=="string"||d.password.length<1||d.password.length>1024)fail(400);
  let auth=await upstream("/auth/v1/token?grant_type=password",{method:"POST",payload:{email,password:d.password}});
  if(typeof auth?.access_token!=="string"||!UUID.test(auth?.user?.id??"")||!Number.isFinite(auth.expires_in))fail(502);
  const expires=Date.now()+Math.min(1800,auth.expires_in)*1000;
  if(expires<=Date.now())fail(401);
  const s={token:auth.access_token,actor:auth.user.id,expires};
  await rpc(s,"palma_bootstrap_personal",{});
  sessions.delete(sid);const fresh=randomBytes(32).toString("hex");sessions.set(fresh,s);setCookie(res,fresh);
  return {actor:s.actor,expires};
 }
 if(p==="/api/logout"){
  const s=sessions.get(sid);sessions.delete(sid);setCookie(res,"");
  if(s)try{await upstream("/auth/v1/logout?scope=local",{token:s.token,method:"POST"});}catch{return {local:true,upstream:false};}
  return {local:true,upstream:true};
 }
 const s=sessions.get(sid);if(!s)fail(401);
 // Auth HTTP verification; RLS remains the ultimate authority on business data.
 try{const u=await upstream("/auth/v1/user",{token:s.token});if(u.id!==s.actor)fail(401);}catch(e){if(e.status===401||e.status===403){sessions.delete(sid);setCookie(res,"");}throw e;}
 if(p==="/api/workspaces")return query(s,"workspaces",{select:"id,name,kind",order:"created_at.asc",limit:"50"});
 if(p==="/api/create-workspace")return rpc(s,"palma_create_workspace",{p_name:text(d.name,160),p_kind:"firm"});
 const w=uuid(d.workspace);
 if(p==="/api/workspace"){
  const [ws,matters,resources,versions,intakes]=await Promise.all([
   query(s,"workspaces",{select:"id,name,kind",id:"eq."+w,limit:"1"}),
   query(s,"matters",{select:"id,title",workspace_id:"eq."+w,order:"created_at.desc",limit:"50"}),
   query(s,"resources",{select:"id,matter_id,kind,title,status",workspace_id:"eq."+w,order:"created_at.desc",limit:"100"}),
   query(s,"document_versions",{select:"id,document_id,version_no,state",workspace_id:"eq."+w,state:"eq.ready",limit:"100"}),
   query(s,"matter_intakes",{select:"matter_id,client_name",workspace_id:"eq."+w,order:"matter_id.asc",limit:"100"})]);
  if(!Array.isArray(ws)||ws.length!==1)fail(403);
  return {workspace:ws[0],matters,resources,versions,intakes,limited:true};
 }
 if(p==="/api/create-client-matter")return rpc(s,"palma_create_client_matter",{p_workspace:w,p_title:text(d.title,240),p_client_name:text(d.clientName,160),p_request:uuid(d.request)});
 if(p==="/api/create-matter")return rpc(s,"palma_create_matter",{p_workspace:w,p_title:text(d.title,240)});
 if(p==="/api/create-task")return rpc(s,"palma_create_resource",{p_workspace:w,p_matter:uuid(d.matter),p_kind:"task",p_title:text(d.title,240),p_assignee:s.actor});
 if(p==="/api/create-document")return rpc(s,"palma_create_resource",{p_workspace:w,p_matter:uuid(d.matter),p_kind:"document",p_title:text(d.title,240),p_assignee:null});
 if(p==="/api/search")return rpc(s,"palma_search_workspace",{p_workspace:w,p_query:text(d.query,120)});
 if(p==="/api/complete-task")return rpc(s,"palma_complete_task",{p_workspace:w,p_resource:uuid(d.task)});
 if(p==="/api/compare")return rpc(s,"palma_request_comparison_in_workspace",{p_workspace:w,p_old:uuid(d.old),p_new:uuid(d.new)});
 if(p==="/api/comparison"){
  const job=await rpc(s,"palma_get_comparison",{p_job:uuid(d.job)});
  const ids=[uuid(job.old_version),uuid(job.new_version)];
  const visible=await query(s,"document_versions",{select:"id",workspace_id:"eq."+w,id:"in.("+ids.join(",")+")",limit:"2"});
  if(!Array.isArray(visible)||visible.length!==2)fail(403);
  // Status only in this preview. Never send derived content to an unready renderer.
  return {id:job.id,state:job.state};
 }
 fail(404);
}
const server=http.createServer(async(req,res)=>{
 headers(res);
 try{
  // Loopback host and exact Origin block cross-origin pages and DNS rebinding.
  if(req.headers.host!==HOST+":"+PORT)fail(403);
  const p=req.url;
  if(req.method==="GET"&&files.has(p)){const [file,mime]=files.get(p);res.writeHead(200,{"Content-Type":mime});res.end(await readFile(new URL(file,import.meta.url)));return;}
  if(req.method!=="POST"||typeof p!=="string"||!p.startsWith("/api/"))fail(404);
  if(req.headers.origin!==ORIGIN||req.headers["sec-fetch-site"]==="cross-site")fail(403);
  const result=await dispatch(req,res,p,await body(req));reply(res,200,result);
 }catch(e){if(!res.headersSent)reply(res,e instanceof HttpError?e.status:500,{error:"request_failed"});else res.end();}
});
server.requestTimeout=20000;server.headersTimeout=10000;server.maxHeadersCount=64;
server.listen(PORT,HOST,()=>console.log("Palma connected preview listening on "+ORIGIN+" (local synthetic data only)"));
