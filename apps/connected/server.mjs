// Local-only connected preview. No service-role key, no production configuration.
import http from "node:http";
import {randomBytes,createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
const PORT=4174, HOST="127.0.0.1", ORIGIN="http://"+HOST+":"+PORT;
const BASE="http://127.0.0.1:54321";
const KEY=process.env.PALMA_LOCAL_ANON_KEY;
if(!KEY||KEY.length>8192)throw Error("Set PALMA_LOCAL_ANON_KEY from local Supabase status");
const files=new Map([
 ["/",["index.html","text/html; charset=utf-8"]],
 ["/app.mjs",["app.mjs","text/javascript; charset=utf-8"]],
 ["/capture.mjs",["capture.mjs","text/javascript; charset=utf-8"]],
 ["/time-live-view.mjs",["time-live-view.mjs","text/javascript; charset=utf-8"]],
 ["/evidence-reader.mjs",["evidence-reader.mjs","text/javascript; charset=utf-8"]],
 ["/evidence-reader.css",["evidence-reader.css","text/css; charset=utf-8"]],
 ["/party-directory.mjs",["party-directory.mjs","text/javascript; charset=utf-8"]],
 ["/matter-commercial.mjs",["matter-commercial.mjs","text/javascript; charset=utf-8"]],
 ["/letterheads.mjs",["letterheads.mjs","text/javascript; charset=utf-8"]],
 ["/sign-drafts.mjs",["sign-drafts.mjs","text/javascript; charset=utf-8"]],
 ["/sign-draft-session.mjs",["sign-draft-session.mjs","text/javascript; charset=utf-8"]],
 ["/sign-drafts.css",["sign-drafts.css","text/css; charset=utf-8"]],
 ["/finance-terms.mjs",["finance-terms.mjs","text/javascript; charset=utf-8"]],
 ["/calendar.mjs",["calendar.mjs","text/javascript; charset=utf-8"]],
 ["/calendar-split.mjs",["calendar-split.mjs","text/javascript; charset=utf-8"]],
 ["/calendar-adjustment.mjs",["calendar-adjustment.mjs","text/javascript; charset=utf-8"]],
 ["/calendar-adjustment-review.mjs",["calendar-adjustment-review.mjs","text/javascript; charset=utf-8"]],
 ["/capture.css",["capture.css","text/css; charset=utf-8"]],
 ["/style.css",["../demo/style.css","text/css; charset=utf-8"]],
 ...["tokens.css","components.css","mark-24.svg","mark-32.svg","favicon.svg","brand.css","materials.css","privacy.css","focus.css","wordmark-he.svg","wordmark-en.svg","flow.css","flow.mjs","cascade.mjs","attention-policy.mjs","time-live.mjs","worktime.mjs","semantic.mjs","sign-layout.mjs","symbols.mjs","schedule-split.mjs","schedule-split-view.mjs","schedule-range.mjs","schedule-adjustment.mjs","schedule-adjustment-view.mjs","schedule-split.css","calendar-zone.mjs"].map(p=>["/packages/design-system/"+p,["../../packages/design-system/"+p,p.endsWith(".css")?"text/css; charset=utf-8":p.endsWith(".mjs")?"text/javascript; charset=utf-8":"image/svg+xml"]]),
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
function headers(res){res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Frame-Options","DENY");res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'");}
// PDF preview metadata is a restricted JSON contract (ASCII keys, integer geometry).
function canonicalPreview(value){
 if(value===null||typeof value==="boolean"||typeof value==="string")return JSON.stringify(value);
 if(typeof value==="number"&&Number.isSafeInteger(value))return String(value);
 if(Array.isArray(value))return "["+value.map(canonicalPreview).join(",")+"]";
 if(value&&typeof value==="object")return "{"+Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+canonicalPreview(value[k])).join(",")+"}";
 fail(502);
}
function reply(res,status,data){res.writeHead(status,{"Content-Type":"application/json; charset=utf-8"});res.end(JSON.stringify(data));}
function cookie(req){return (req.headers.cookie??"").split(";").map(x=>x.trim()).find(x=>/^palma_local=[0-9a-f]{64}$/.test(x))?.slice(12);}
function setCookie(res,id){res.setHeader("Set-Cookie","palma_local="+id+"; HttpOnly; SameSite=Strict; Path=/; Max-Age="+(id?1800:0));}
function prune(){const now=Date.now();for(const [id,s] of sessions)if(s.expires<=now)sessions.delete(id);while(attempts.length&&attempts[0]<now-60000)attempts.shift();}
async function body(req,maxBytes=8192){if(!(req.headers["content-type"]??"").startsWith("application/json"))fail(415);let chunks=[],n=0;for await(const chunk of req){n+=chunk.length;if(n>maxBytes)fail(413);chunks.push(chunk);}try{const v=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(!v||typeof v!=="object"||Array.isArray(v))fail(400);return v;}catch{fail(400);}}
async function upstream(path,{token,method="GET",payload,maxResponse=2*1024*1024}={}){
 let r;
 try{r=await fetch(BASE+path,{method,headers:{apikey:KEY,Authorization:"Bearer "+(token??KEY),"Content-Type":"application/json"},body:payload===undefined?undefined:JSON.stringify(payload),redirect:"error",signal:AbortSignal.timeout(12000)});}catch{fail(502);}
 if(!r.ok){if(r.status===401||r.status===403)fail(r.status);if(r.status===400||r.status===409||r.status===422)fail(400);if(r.status===429)fail(429);fail(502);}
 if(r.status===204)return null;
 // Bounded read rather than buffering arbitrary upstream output.
 const reader=r.body?.getReader();if(!reader)return null;
 let chunks=[],n=0;
 for(;;){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>maxResponse){await reader.cancel();fail(502);}chunks.push(Buffer.from(value));}
 try{return JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{fail(502);}
}
const rpc=(s,name,payload)=>upstream("/rest/v1/rpc/"+name,{token:s.token,method:"POST",payload});
const query=(s,table,params)=>upstream("/rest/v1/"+table+"?"+new URLSearchParams(params),{token:s.token});

// Raw upload is scoped to an existing reservation, not a caller-supplied storage path.
// Local-only bounded buffering, one concurrent upload per gateway.
const MAX_UPLOAD=25*1024*1024;
const uploadMimes=new Set(["application/pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document","image/jpeg","image/png"]);
let uploadBusy=false,signPreviewBusy=false;
async function reservation(s,w,v){
 const rows=await query(s,"document_versions",{select:"id,workspace_id,document_id,uploader_id,object_path,mime_type,expected_bytes,state,upload_expires_at",id:"eq."+v,workspace_id:"eq."+w,limit:"1"});
 if(!Array.isArray(rows)||rows.length!==1)fail(403);
 const r=rows[0];
 if(r.object_path!==w+"/"+uuid(r.document_id)+"/"+v)fail(502);
 return r;
}
async function upload(req,res,inbox=false){
 prune();const sid=cookie(req),s=sessions.get(sid);if(!s)fail(401);
 const u=await upstream("/auth/v1/user",{token:s.token});if(u.id!==s.actor)fail(401);
 const w=uuid(req.headers["x-palma-workspace"]);
 let r,v,request,bucket="palma-documents";
 if(inbox){
  request=uuid(req.headers["x-palma-request"]);
  const i=await rpc(s,"palma_get_inbox",{p_workspace:w,p_request:request});
  if(i?.workspace!==w||i.request!==request||i.state!=="awaiting_upload"||Date.parse(i.expires)<=Date.now())fail(403);
  v=uuid(i.item);bucket="palma-inbox";
  r={mime_type:i.mime,expected_bytes:i.bytes,object_path:w+"/"+uuid(s.actor)+"/"+v};
 }else{
  v=uuid(req.headers["x-palma-version"]);r=await reservation(s,w,v);
  if(r.uploader_id!==s.actor||r.state!=="reserved"||Date.parse(r.upload_expires_at)<=Date.now())fail(403);
 }
 const mime=req.headers["content-type"],n=Number(req.headers["content-length"]);
 if(!uploadMimes.has(mime)||mime!==r.mime_type||!Number.isSafeInteger(n)||n<1||n>MAX_UPLOAD||n!==Number(r.expected_bytes))fail(400);
 if(uploadBusy)fail(429);uploadBusy=true;
 try{
  let chunks=[],total=0;
  for await(const c of req){total+=c.length;if(total>n||total>MAX_UPLOAD)fail(413);chunks.push(c);}
  if(total!==n)fail(400);
  if(sessions.get(sid)!==s||s.expires<=Date.now())fail(401);
  // RLS checks current user, expiry and share authority again at object insertion.
  let response;
  try{response=await fetch(BASE+"/storage/v1/object/"+bucket+"/"+r.object_path,{
   method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+s.token,"Content-Type":mime,"x-upsert":"false"},
   body:Buffer.concat(chunks,total),redirect:"error",signal:AbortSignal.timeout(20000)
  });}catch{fail(502);}
  if(!response.ok){await response.body?.cancel();if([401,403,409,429].includes(response.status))fail(response.status);if(response.status===400)fail(400);fail(502);}
  await response.body?.cancel();
  // Not a scan result; finalize is a separate explicit RPC, retry by same version ID.
  return inbox?{item:v,request,state:"uploaded_unfinalized"}:{version:v,state:"uploaded_unfinalized"};
 }finally{uploadBusy=false;}
}


const exportExt={"application/pdf":"pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document":"docx","image/jpeg":"jpg","image/png":"png"};
let exportBusy=false;
async function originalExport(req,res,d){
 prune();const sid=cookie(req),s=sessions.get(sid);if(!s)fail(401);
 if(d.confirmed!==true)fail(400);
 const w=uuid(d.workspace),v=uuid(d.version);
 const u=await upstream("/auth/v1/user",{token:s.token});if(u.id!==s.actor)fail(401);
 if(exportBusy)fail(429);exportBusy=true;
 try{
  const r=await rpc(s,"palma_preview_original_export",{p_workspace:w,p_version:v});
  if(r?.workspace!==w||r.version!==v||!uploadMimes.has(r.mime)||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>MAX_UPLOAD||!Number.isSafeInteger(r.number)||r.number<1)fail(502);
  const path=w+"/"+uuid(r.document)+"/"+v;
  const algorithms=[["sha-256","sha256",64],["sha-512","sha512",128],["sha3-512","sha3-512",128]];
  if(r.integrity?.policy!=="palma.integrity.v1"||r.integrity.source_bytes!==r.bytes||Object.keys(r.integrity.digests??{}).length!==3)fail(502);
  for(const [key,,size] of algorithms)if(typeof r.integrity.digests[key]!=="string"||!new RegExp("^[0-9a-f]{"+size+"}$").test(r.integrity.digests[key]))fail(502);
  let upstreamFile;
  try{upstreamFile=await fetch(BASE+"/storage/v1/object/authenticated/palma-documents/"+path,{headers:{apikey:KEY,Authorization:"Bearer "+s.token},redirect:"error",signal:AbortSignal.timeout(20000)});}catch{fail(502);}
  if(!upstreamFile.ok){await upstreamFile.body?.cancel();fail([401,403,404].includes(upstreamFile.status)?403:502);}
  const reader=upstreamFile.body?.getReader();if(!reader)fail(502);
  let chunks=[],n=0;
  try{for(;;){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>r.bytes){await reader.cancel();fail(502);}chunks.push(Buffer.from(value));}}catch(e){if(e instanceof HttpError)throw e;fail(502);}
  if(n!==r.bytes)fail(502);const data=Buffer.concat(chunks,n);
  for(const [key,algorithm] of algorithms)if(createHash(algorithm).update(data).digest("hex")!==r.integrity.digests[key])fail(502);
  if(sessions.get(sid)!==s||s.expires<=Date.now()||res.destroyed)fail(401);
  const again=await rpc(s,"palma_authorize_original_export",{p_workspace:w,p_version:v,p_manifest:r.integrity});
  if(again?.workspace!==w||again.version!==v||again.document!==r.document||again.mime!==r.mime||again.bytes!==n||again.number!==r.number)fail(502);
  if(sessions.get(sid)!==s||s.expires<=Date.now()||res.destroyed)fail(401);
  // Safe deterministic filename, no client name or untrusted title in HTTP headers.
  res.writeHead(200,{"Content-Type":"application/octet-stream","Content-Disposition":'attachment; filename="palma-'+v+'-v'+r.number+'.'+exportExt[r.mime]+'"',"Content-Length":n,"X-Palma-Original-Mime":r.mime,"X-Palma-Version":v});
  res.end(data);
 }finally{exportBusy=false;}
}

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
 if(p==="/api/team-page"||p==="/api/matter-people-page"){
  const after=d.after==null?null:uuid(d.after);
  const result=p==="/api/team-page"?await rpc(s,"palma_team_page",{p_workspace:w,p_after:after}):await rpc(s,"palma_matter_people_page",{p_workspace:w,p_matter:uuid(d.matter),p_after:after});
  if(!Array.isArray(result)||result.length>51)fail(502);
  const items=result.slice(0,50);
  return {workspace:w,matter:p==="/api/team-page"?null:d.matter,items,next:result.length>50?items.at(-1).user_id:null};
 }
 if(["/api/finance-entities","/api/finance-terms","/api/finance-history","/api/finance-save"].includes(p)){
  const exact=keys=>Object.keys(d).length===keys.length&&keys.every(k=>Object.hasOwn(d,k));
  if(p==="/api/finance-entities"){
   if(!exact(["workspace","after"]))fail(400);
   return rpc(s,"palma_finance_term_entities",{p_workspace:w,p_after:d.after===null?null:uuid(d.after)});
  }
  const e=uuid(d.entity);
  if(p==="/api/finance-terms"){
   if(!exact(["workspace","entity","after"]))fail(400);
   return rpc(s,"palma_finance_term_list",{p_workspace:w,p_entity:e,p_after:d.after===null?null:uuid(d.after)});
  }
  if(p==="/api/finance-history"){
   if(!exact(["workspace","entity","object","before"])||(d.before!==null&&(!Number.isSafeInteger(d.before)||d.before<1||d.before>1000000)))fail(400);
   return rpc(s,"palma_finance_term_history",{p_workspace:w,p_entity:e,p_object:uuid(d.object),p_before:d.before});
  }
  if(!exact(["workspace","entity","object","operation","expected","kind","title","from","until","terms"])
   ||!Number.isSafeInteger(d.expected)||d.expected<0||d.expected>999999||!["rate-card","fee-template"].includes(d.kind)
   ||(d.object===null)!==(d.expected===0)||typeof d.from!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d.from)
   ||(d.until!==null&&(typeof d.until!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d.until)))
   ||!d.terms||typeof d.terms!=="object"||Array.isArray(d.terms))fail(400);
  return rpc(s,"palma_finance_term_save",{p_workspace:w,p_entity:e,p_object:d.object===null?null:uuid(d.object),p_operation:uuid(d.operation),p_expected:d.expected,p_kind:d.kind,p_title:text(d.title,120),p_from:d.from,p_until:d.until,p_terms:d.terms});
 }
 // Signing drafts only: no endpoints for preparation, sending or executing a signature.
 if(p==="/api/sign-preview-read"){
  if(Object.keys(d).length!==4||!["workspace","matter","version","page"].every(k=>Object.hasOwn(d,k))||!Number.isSafeInteger(d.page)||d.page<1||d.page>20)fail(400);
  const matter=uuid(d.matter),version=uuid(d.version);
  if(signPreviewBusy)fail(429);signPreviewBusy=true;
  try{
   const result=await upstream("/rest/v1/rpc/palma_sign_preview_read",{token:s.token,method:"POST",payload:{p_workspace:w,p_matter:matter,p_version:version,p_page:d.page},maxResponse:12*1024*1024});
   if(sessions.get(sid)!==s||s.expires<=Date.now())fail(401);
   if(result?.workspace!==w||result.matter!==matter||result.version!==version||result.page!==d.page||result.signable!==false)fail(502);
   if(result.status==="unavailable")return result;
   const meta=result.metadata,r=meta?.raster;
   if(result.status!=="ready"||meta?.schema!=="palma.pdf.preview.v1"||meta.signable!==false||meta.renderedPage!==d.page||r?.mime!=="image/png"||!Number.isSafeInteger(r.width)||r.width<1||r.width>1600||!Number.isSafeInteger(r.height)||r.height<1||r.height>1600||typeof result.png!=="string"||result.png.length>11184812)fail(502);
   const {previewSha256,...metadataBody}=meta;
   if(typeof previewSha256!=="string"||createHash("sha256").update(canonicalPreview(metadataBody),"utf8").digest("hex")!==previewSha256)fail(502);
   const raw=Buffer.from(result.png,"base64");
   if(raw.length<33||raw.length>8388608||raw.length!==r.bytes||raw.toString("base64")!==result.png||raw.subarray(0,16).toString("hex")!=="89504e470d0a1a0a0000000d49484452"||raw.readUInt32BE(16)!==r.width||raw.readUInt32BE(20)!==r.height||createHash("sha256").update(raw).digest("hex")!==r.sha256)fail(502);
   return result;
  }finally{signPreviewBusy=false;}
 }
 if(["/api/sign-review-checkpoint","/api/sign-review-acknowledge"].includes(p)){
  const ack=p==="/api/sign-review-acknowledge",keys=["workspace","matter","draft","revision",...(ack?["reviewSha256","confirmation"]:[])];
  if(Object.keys(d).length!==keys.length||!keys.every(k=>Object.hasOwn(d,k))||!Number.isSafeInteger(d.revision)||d.revision<1||d.revision>1000000)fail(400);
  const draft=uuid(d.draft),args={p_workspace:w,p_matter:uuid(d.matter),p_draft:draft,p_revision:d.revision};
  if(ack){if(typeof d.reviewSha256!=="string"||!/^[a-f0-9]{64}$/.test(d.reviewSha256)||d.confirmation!=="reference-review-only-v1")fail(400);Object.assign(args,{p_review_sha256:d.reviewSha256,p_confirmation:d.confirmation});}
  const r=await rpc(s,ack?"palma_sign_review_acknowledge":"palma_sign_review_checkpoint",args);
  if(r?.draft!==draft||r.revision!==d.revision||r.signable!==false||r.sendable!==false)fail(502);
  if(ack&&(r.status!=="acknowledged_reference"||r.reviewSha256!==d.reviewSha256||typeof r.replayed!=="boolean"))fail(502);
  if(!ack&&(!["unavailable","superseded","expired","awaiting_owner_review","acknowledged_reference"].includes(r.status)||typeof r.acknowledged!=="boolean"))fail(502);
  return r;
 }
 if(p==="/api/sign-review-read"){
  if(Object.keys(d).length!==4||!["workspace","matter","draft","revision"].every(k=>Object.hasOwn(d,k))||!Number.isSafeInteger(d.revision)||d.revision<1||d.revision>1000000)fail(400);
  const draft=uuid(d.draft);
  const result=await rpc(s,"palma_sign_review_read",{p_workspace:w,p_matter:uuid(d.matter),p_draft:draft,p_revision:d.revision});
  if(result?.draft!==draft||result.revision!==d.revision||result.signable!==false)fail(502);
  if(result.status==="unavailable")return result;
  if(result.status!=="archived_reference"||typeof result.superseded!=="boolean"||typeof result.reviewText!=="string"||Buffer.byteLength(result.reviewText)>1048576||createHash("sha256").update(result.reviewText,"utf8").digest("hex")!==result.reviewSha256)fail(502);
  if(JSON.parse(result.reviewText).signable!==false)fail(502);
  return result;
 }
 if(["/api/sign-draft-save","/api/sign-draft-read","/api/sign-draft-list","/api/sign-draft-receipts"].includes(p)){
  const exact=keys=>Object.keys(d).length===keys.length&&keys.every(k=>Object.hasOwn(d,k));
  const bounded=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  const scope={p_workspace:w,p_matter:uuid(d.matter)};
  if(p==="/api/sign-draft-read"){
   if(!exact(["workspace","matter","draft","revision"])||(d.revision!==null&&!bounded(d.revision,1,1000000)))fail(400);
   return rpc(s,"palma_sign_draft_read",{...scope,p_draft:uuid(d.draft),p_revision:d.revision});
  }
  if(p==="/api/sign-draft-list"||p==="/api/sign-draft-receipts"){
   if(!exact(["workspace","matter","version","after"]))fail(400);
   return rpc(s,p==="/api/sign-draft-list"?"palma_sign_draft_list":"palma_sign_draft_receipts",{...scope,p_version:uuid(d.version),p_after:d.after===null?null:uuid(d.after)});
  }
  if(!exact(["workspace","matter","version","draft","operation","expected","layout"])||!bounded(d.expected,0,999999)||(d.draft===null)!==(d.expected===0)
   ||!d.layout||typeof d.layout!=="object"||Array.isArray(d.layout)||Buffer.byteLength(JSON.stringify(d.layout),"utf8")>100000
   ||!Array.isArray(d.layout.recipients)||d.layout.recipients.length<1||d.layout.recipients.length>50||!Array.isArray(d.layout.fields)||d.layout.fields.length>500)fail(400);
  return rpc(s,"palma_sign_draft_save",{...scope,p_version:uuid(d.version),p_draft:d.draft===null?null:uuid(d.draft),p_operation:uuid(d.operation),p_expected:d.expected,p_layout:d.layout});
 }
 if(["/api/office-profile-read","/api/office-profile-save"].includes(p)){
  const save=p==="/api/office-profile-save",keys=["workspace","language",...(save?["expected","operation","contacts"]:["revision"])];
  if(Object.keys(d).length!==keys.length||!keys.every(k=>Object.hasOwn(d,k))||!["he","en","ar"].includes(d.language))fail(400);
  if(!save){if(d.revision!==null&&(!Number.isSafeInteger(d.revision)||d.revision<1||d.revision>1000000))fail(400);return rpc(s,"palma_office_profile_read",{p_workspace:w,p_language:d.language,p_revision:d.revision});}
  if(!Number.isSafeInteger(d.expected)||d.expected<0||d.expected>999999||!Array.isArray(d.contacts)||d.contacts.length>48||Buffer.byteLength(JSON.stringify(d.contacts),"utf8")>16000)fail(400);
  return rpc(s,"palma_office_profile_save",{p_workspace:w,p_language:d.language,p_expected:d.expected,p_operation:uuid(d.operation),p_contacts:d.contacts});
 }
 if(["/api/branch-profile-read","/api/branch-profile-save","/api/letterhead-context-select"].includes(p)){
  const exact=keys=>Object.keys(d).length===keys.length&&keys.every(k=>Object.hasOwn(d,k));
  const bounded=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  if(!["he","en","ar"].includes(d.language))fail(400);
  if(p==="/api/letterhead-context-select"){
   if(!exact(["workspace","branch","entity","language","family","choice","template","revision"])||!["general","contract","litigation","accounting","report","letter","custom"].includes(d.family)||!["auto","named","legacy","none"].includes(d.choice)||(d.choice==="named")!==(d.template!==null)||(d.revision!==null&&!bounded(d.revision,1,1000000))||(["auto","none"].includes(d.choice)&&d.revision!==null))fail(400);
   return rpc(s,"palma_letterhead_context_select",{p_workspace:w,p_branch:d.branch===null?null:uuid(d.branch),p_entity:d.entity===null?null:uuid(d.entity),p_language:d.language,p_family:d.family,p_choice:d.choice,p_template:d.template===null?null:uuid(d.template),p_revision:d.revision});
  }
  const save=p==="/api/branch-profile-save";
  if(!exact(["workspace","branch","language",...(save?["expected","operation","contacts"]:["revision"])]))fail(400);
  const scope={p_workspace:w,p_branch:uuid(d.branch),p_language:d.language};
  if(!save){if(d.revision!==null&&!bounded(d.revision,1,1000000))fail(400);return rpc(s,"palma_branch_profile_read",{...scope,p_revision:d.revision});}
  if(!bounded(d.expected,0,999999)||!Array.isArray(d.contacts)||d.contacts.length>48||Buffer.byteLength(JSON.stringify(d.contacts),"utf8")>16000)fail(400);
  return rpc(s,"palma_branch_profile_save",{...scope,p_expected:d.expected,p_operation:uuid(d.operation),p_contacts:d.contacts});
 }
 if(["/api/office-branches","/api/office-branch-save","/api/letterhead-scope-defaults","/api/letterhead-scope-default","/api/letterhead-scoped-select"].includes(p)){
  const exact=keys=>Object.keys(d).length===keys.length&&keys.every(k=>Object.hasOwn(d,k));
  const bounded=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  if(p==="/api/office-branches"){if(!exact(["workspace"]))fail(400);return rpc(s,"palma_office_branches",{p_workspace:w});}
  if(p==="/api/office-branch-save"){
   if(!exact(["workspace","branch","expected","operation","labels"])||!bounded(d.expected,0,999999)||!d.labels||typeof d.labels!=="object"||Array.isArray(d.labels))fail(400);
   return rpc(s,"palma_office_branch_save",{p_workspace:w,p_branch:uuid(d.branch),p_expected:d.expected,p_operation:uuid(d.operation),p_labels:d.labels});
  }
  if(!["branch","entity"].includes(d.kind))fail(400);
  const scope={p_workspace:w,p_kind:d.kind,p_scope:uuid(d.scope)};
  if(p==="/api/letterhead-scope-defaults"){if(!exact(["workspace","kind","scope"]))fail(400);return rpc(s,"palma_letterhead_scope_defaults",scope);}
  if(!["he","en","ar"].includes(d.language)||!["general","contract","litigation","accounting","report","letter","custom"].includes(d.family))fail(400);
  const context={...scope,p_language:d.language,p_family:d.family};
  if(p==="/api/letterhead-scope-default"){
   if(!exact(["workspace","kind","scope","language","family","template","expected","operation"])||!bounded(d.expected,0,999999))fail(400);
   return rpc(s,"palma_letterhead_scope_default",{...context,p_template:d.template===null?null:uuid(d.template),p_expected:d.expected,p_operation:uuid(d.operation)});
  }
  if(!exact(["workspace","kind","scope","language","family","choice","template","revision"])||!["auto","named","legacy","none"].includes(d.choice)||(d.choice==="named")!==(d.template!==null)||(d.revision!==null&&!bounded(d.revision,1,1000000))||(["auto","none"].includes(d.choice)&&d.revision!==null))fail(400);
  return rpc(s,"palma_letterhead_scoped_select",{...context,p_choice:d.choice,p_template:d.template===null?null:uuid(d.template),p_revision:d.revision});
 }
 if(p==="/api/letterhead-lifecycle"){
  if(Object.keys(d).length!==5||!["workspace","template","expected","operation","archived"].every(k=>Object.hasOwn(d,k))||!Number.isSafeInteger(d.expected)||d.expected<0||d.expected>999999||typeof d.archived!=="boolean")fail(400);
  return rpc(s,"palma_letterhead_lifecycle",{p_workspace:w,p_template:uuid(d.template),p_expected:d.expected,p_operation:uuid(d.operation),p_archived:d.archived});
 }
 if(["/api/letterhead-library","/api/letterhead-named-read","/api/letterhead-named-save","/api/letterhead-family-default","/api/letterhead-select"].includes(p)){
  const exact=keys=>Object.keys(d).length===keys.length&&keys.every(k=>Object.hasOwn(d,k));
  const bounded=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  if(p==="/api/letterhead-library"){if(!exact(["workspace"]))fail(400);return rpc(s,"palma_letterhead_library",{p_workspace:w});}
  if(p==="/api/letterhead-named-read"){
   if(!exact(["workspace","template","revision"])||(d.revision!==null&&!bounded(d.revision,1,1000000)))fail(400);
   return rpc(s,"palma_letterhead_named_read",{p_workspace:w,p_template:uuid(d.template),p_revision:d.revision});
  }
  if(!["he","en","ar"].includes(d.language)||!["general","contract","litigation","accounting","report","letter","custom"].includes(d.family))fail(400);
  const scope={p_workspace:w,p_language:d.language,p_family:d.family};
  if(p==="/api/letterhead-select"){
   if(!exact(["workspace","language","family","choice","template","revision"])||!["auto","named","legacy","none"].includes(d.choice)||(d.choice==="named")!==(d.template!==null)||(d.revision!==null&&!bounded(d.revision,1,1000000))||(["auto","none"].includes(d.choice)&&d.revision!==null))fail(400);
   return rpc(s,"palma_letterhead_select",{...scope,p_choice:d.choice,p_template:d.template===null?null:uuid(d.template),p_revision:d.revision});
  }
  const save=p==="/api/letterhead-named-save";
  if(!exact(["workspace","template","language","family","expected","operation",...(save?["layout"]:[])])||!bounded(d.expected,0,999999))fail(400);
  if(save&&(!d.layout||typeof d.layout!=="object"||Array.isArray(d.layout)||Buffer.byteLength(JSON.stringify(d.layout),"utf8")>32000))fail(400);
  return rpc(s,save?"palma_letterhead_named_save":"palma_letterhead_family_default",{...scope,p_template:!save&&d.template===null?null:uuid(d.template),p_expected:d.expected,p_operation:uuid(d.operation),...(save?{p_layout:d.layout}:{})});
 }
 if(["/api/brand-catalog","/api/brand-stage","/api/brand-read","/api/brand-publish","/api/brand-discard"].includes(p)){
  const exact=keys=>Object.keys(d).length===keys.length&&keys.every(k=>Object.hasOwn(d,k));
  if(p==="/api/brand-catalog"){if(!exact(["workspace"]))fail(400);return rpc(s,"palma_brand_catalog",{p_workspace:w});}
  if(p==="/api/brand-stage"){
   if(!exact(["workspace","operation","label","data"])||typeof d.data!=="string"||d.data.length>699052||!/^[A-Za-z0-9+/]+={0,2}$/.test(d.data))fail(400);
   return rpc(s,"palma_brand_stage",{p_workspace:w,p_operation:uuid(d.operation),p_label:text(d.label,100),p_data:d.data});
  }
  if(p==="/api/brand-discard"){if(!exact(["workspace","asset"]))fail(400);return rpc(s,"palma_brand_discard",{p_workspace:w,p_asset:uuid(d.asset)});}
  if(!exact(["workspace","asset","digest"])||typeof d.digest!=="string"||!/^[a-f0-9]{64}$/.test(d.digest))fail(400);
  return rpc(s,p==="/api/brand-read"?"palma_brand_read":"palma_brand_publish",{p_workspace:w,p_asset:uuid(d.asset),p_digest:d.digest});
 }
 if(["/api/letterhead-catalog","/api/letterhead-resolve","/api/letterhead-save","/api/letterhead-default"].includes(p)){
  const exact=keys=>Object.keys(d).length===keys.length&&keys.every(k=>Object.hasOwn(d,k));
  if(p==="/api/letterhead-catalog"){
   if(!exact(["workspace"]))fail(400);
   return rpc(s,"palma_letterhead_catalog",{p_workspace:w});
  }
  const resolve=p==="/api/letterhead-resolve";
  if(!(resolve&&d.language===null)&&!["he","en","ar"].includes(d.language))fail(400);
  if(resolve){
   if(!exact(["workspace","language","revision"])||(d.revision!==null&&(!d.language||!Number.isSafeInteger(d.revision)||d.revision<1||d.revision>1000000)))fail(400);
   return rpc(s,"palma_letterhead_resolve",{p_workspace:w,p_language:d.language,p_revision:d.revision});
  }
  const save=p==="/api/letterhead-save";
  if(!exact(["workspace","language","expected","operation",...(save?["layout"]:[])])||!Number.isSafeInteger(d.expected)||d.expected<0||d.expected>999999)fail(400);
  if(save&&(!d.layout||typeof d.layout!=="object"||Array.isArray(d.layout)||Buffer.byteLength(JSON.stringify(d.layout),"utf8")>32000))fail(400);
  return rpc(s,save?"palma_letterhead_save":"palma_letterhead_default",{p_workspace:w,p_language:d.language,p_expected:d.expected,p_operation:uuid(d.operation),...(save?{p_layout:d.layout}:{})});
 }
 if(["/api/finance-contract-read","/api/finance-contract-save"].includes(p)){
  const save=p==="/api/finance-contract-save",keys=["workspace","entity","matter","agreement","version",...(save?["expected","operation","clauses"]:["revision"])];
  if(Object.keys(d).length!==keys.length||!keys.every(k=>Object.hasOwn(d,k))||!Number.isSafeInteger(d.version)||d.version<1||d.version>1000000)fail(400);
  const scope={p_workspace:w,p_entity:uuid(d.entity),p_matter:uuid(d.matter),p_agreement:uuid(d.agreement),p_version:d.version};
  if(!save){if(d.revision!==null&&(!Number.isSafeInteger(d.revision)||d.revision<1||d.revision>1000000))fail(400);
   return rpc(s,"palma_finance_contract_read",{...scope,p_revision:d.revision});}
  if(!Number.isSafeInteger(d.expected)||d.expected<0||d.expected>999999||!d.clauses||typeof d.clauses!=="object"||Array.isArray(d.clauses)||Buffer.byteLength(JSON.stringify(d.clauses),"utf8")>6500)fail(400);
  return rpc(s,"palma_finance_contract_save",{...scope,p_expected:d.expected,p_operation:uuid(d.operation),p_clauses:d.clauses});
 }
 if(["/api/finance-snapshot-read","/api/finance-snapshot-create"].includes(p)){
  const keys=["workspace","entity","matter","agreement","version"];
  if(Object.keys(d).length!==keys.length||!keys.every(k=>Object.hasOwn(d,k))||!Number.isSafeInteger(d.version)||d.version<1||d.version>1000000)fail(400);
  return rpc(s,p==="/api/finance-snapshot-create"?"palma_finance_snapshot_create":"palma_finance_snapshot_read",{p_workspace:w,p_entity:uuid(d.entity),p_matter:uuid(d.matter),p_agreement:uuid(d.agreement),p_version:d.version});
 }
 if(p==="/api/finance-review-queue"){
  if(Object.keys(d).length!==3||!["workspace","entity","after"].every(k=>Object.hasOwn(d,k)))fail(400);
  return rpc(s,"palma_finance_review_queue",{p_workspace:w,p_entity:uuid(d.entity),p_after:d.after===null?null:uuid(d.after)});
 }
 if(["/api/finance-review-status","/api/finance-review-command"].includes(p)){
  const command=p==="/api/finance-review-command",keys=["workspace","entity","matter","agreement","version",...(command?["operation","action",...(Object.hasOwn(d,"reason")?["reason"]:[])]:[])];
  if(Object.keys(d).length!==keys.length||!keys.every(k=>Object.hasOwn(d,k))||!Number.isSafeInteger(d.version)||d.version<1||d.version>1000000||(command&&!["submit","approve","return","self-review"].includes(d.action)))fail(400);
  const scope={p_workspace:w,p_entity:uuid(d.entity),p_matter:uuid(d.matter),p_agreement:uuid(d.agreement),p_version:d.version};
  if(command&&d.action==="return"&&(typeof d.reason!=="string"||!d.reason.trim()||d.reason.length>500))fail(400);
  if(command&&d.action!=="return"&&Object.hasOwn(d,"reason"))fail(400);
  return rpc(s,command?"palma_finance_review_decision":"palma_finance_review_status",{...scope,...(command?{p_operation:uuid(d.operation),p_action:d.action,p_reason:d.reason??null}:{})});
 }
 if(["/api/party-capabilities","/api/party-receipts","/api/finance-term-version","/api/finance-term-receipts"].includes(p)){
  const exact=keys=>Object.keys(d).length===keys.length&&keys.every(k=>Object.hasOwn(d,k));
  if(p==="/api/party-capabilities"||p==="/api/party-receipts"){
   if(!exact(["workspace"]))fail(400);
   return rpc(s,p==="/api/party-capabilities"?"palma_party_capabilities":"palma_party_receipts",{p_workspace:w});
  }
  if(p==="/api/finance-term-receipts"){
   if(!exact(["workspace","entity"]))fail(400);
   return rpc(s,"palma_finance_term_receipts",{p_workspace:w,p_entity:uuid(d.entity)});
  }
  if(!exact(["workspace","entity","object","version"])||!Number.isSafeInteger(d.version)||d.version<1||d.version>1000000)fail(400);
  return rpc(s,"palma_finance_term_version",{p_workspace:w,p_entity:uuid(d.entity),p_object:uuid(d.object),p_version:d.version});
 }
 if(p==="/api/matter-party-capabilities"){
  if(Object.keys(d).length!==2||!Object.hasOwn(d,"workspace")||!Object.hasOwn(d,"matter"))fail(400);
  return rpc(s,"palma_matter_party_capabilities",{p_workspace:w,p_matter:uuid(d.matter)});
 }
 if(["/api/party-command","/api/party-list","/api/matter-party-list","/api/party-matter-list"].includes(p)){
  const exact=keys=>Object.keys(d).length===keys.length&&keys.every(k=>Object.hasOwn(d,k));
  const cursor=()=>d.after===null?null:uuid(d.after);
  if(p==="/api/party-list"){
   if(!exact(["workspace","after"]))fail(400);
   return rpc(s,"palma_party_list",{p_workspace:w,p_after:cursor()});
  }
  if(p==="/api/matter-party-list"){
   if(!exact(["workspace","matter","after"]))fail(400);
   return rpc(s,"palma_matter_party_list",{p_workspace:w,p_matter:uuid(d.matter),p_after:cursor()});
  }
  if(p==="/api/party-matter-list"){
   if(!exact(["workspace","party","after"]))fail(400);
   return rpc(s,"palma_party_matter_list",{p_workspace:w,p_party:uuid(d.party),p_after:cursor()});
  }
  if(!exact(["workspace","operation","action","party","matter","name","kind","role","title"])||
   !["create","link","new-matter"].includes(d.action)||
   (d.kind!==null&&!["unspecified","individual","organization"].includes(d.kind))||
   (d.role!==null&&!["client","payer","service-recipient","beneficiary","opposing-party","other"].includes(d.role)))fail(400);
  return rpc(s,"palma_party_command",{p_workspace:w,p_operation:uuid(d.operation),p_action:d.action,p_party:d.party===null?null:uuid(d.party),p_matter:d.matter===null?null:uuid(d.matter),p_name:d.name===null?null:text(d.name,160),p_kind:d.kind,p_role:d.role,p_title:d.title===null?null:text(d.title,240)});
 }
 if(["/api/finance-agreement-list","/api/finance-agreement-history","/api/finance-agreement-save","/api/finance-agreement-receipts","/api/finance-agreement-save-bound","/api/finance-agreement-parties"].includes(p)){
  const exact=keys=>Object.keys(d).length===keys.length&&keys.every(k=>Object.hasOwn(d,k));
  const scope={p_workspace:w,p_entity:uuid(d.entity),p_matter:uuid(d.matter)};
  const version=n=>Number.isSafeInteger(n)&&n>=1&&n<=1000000;
  if(p==="/api/finance-agreement-list"){
   if(!exact(["workspace","entity","matter","after"]))fail(400);
   return rpc(s,"palma_finance_agreement_list",{...scope,p_after:d.after===null?null:uuid(d.after)});
  }
  if(p==="/api/finance-agreement-history"){
   if(!exact(["workspace","entity","matter","agreement","before"])||(d.before!==null&&!version(d.before)))fail(400);
   return rpc(s,"palma_finance_agreement_history",{...scope,p_agreement:uuid(d.agreement),p_before:d.before});
  }
  if(p==="/api/finance-agreement-receipts"){
   if(!exact(["workspace","entity","matter"]))fail(400);
   return rpc(s,"palma_finance_agreement_receipts",scope);
  }
  if(p==="/api/finance-agreement-parties"){
   if(!exact(["workspace","entity","matter","agreement","version"])||!version(d.version))fail(400);
   return rpc(s,"palma_finance_agreement_parties",{...scope,p_agreement:uuid(d.agreement),p_version:d.version});
  }
  const bound=p==="/api/finance-agreement-save-bound";
  const keys=["workspace","entity","matter","agreement","operation","expected","template","templateVersion","rate","rateVersion","from","until"];
  if(bound)keys.push("parties");
  if(bound&&(!Array.isArray(d.parties)||d.parties.length<2||d.parties.length>32||d.parties.some(b=>!b||typeof b!=="object"||Array.isArray(b)||Object.keys(b).length!==2||!Object.hasOwn(b,"party")||!Object.hasOwn(b,"role")||!["client","payer","service-recipient"].includes(b.role))))fail(400);
  const parties=bound?d.parties.map(b=>({party:uuid(b.party),role:b.role})):null;
  if(!exact(keys)
   ||!Number.isSafeInteger(d.expected)||d.expected<0||d.expected>=1000000||(d.agreement===null)!==(d.expected===0)
   ||!version(d.templateVersion)||(d.rate===null?d.rateVersion!==null:!version(d.rateVersion))
   ||typeof d.from!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d.from)
   ||(d.until!==null&&(typeof d.until!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d.until))))fail(400);
  return rpc(s,bound?"palma_finance_agreement_save_bound":"palma_finance_agreement_save",{...scope,p_agreement:d.agreement===null?null:uuid(d.agreement),p_operation:uuid(d.operation),p_expected:d.expected,p_template:uuid(d.template),p_template_version:d.templateVersion,p_rate:d.rate===null?null:uuid(d.rate),p_rate_version:d.rateVersion,p_from:d.from,p_until:d.until,...(bound?{p_parties:parties}:{})});
 }
 if(p==="/api/time-snapshot")return rpc(s,"palma_time_snapshot",{p_workspace:w});
 if(p==="/api/time-drafts")return rpc(s,"palma_time_drafts",{p_workspace:w});
 if(p==="/api/time-command"){
  if(!["start","pause","resume","finish"].includes(d.command)||!Number.isSafeInteger(d.revision)||d.revision<0)fail(400);
  if((d.command==="start")!==(d.session===null))fail(400);
  return rpc(s,"palma_time_command",{p_workspace:w,p_session:d.session===null?null:uuid(d.session),p_operation:uuid(d.operation),p_command:d.command,p_expected_revision:d.revision});
 }

 // Partial reads use the same authenticated actor, RLS and explicit workspace check.
 if(p==="/api/workspace-core"||p==="/api/workspace-versions"){
  const ws=await query(s,"workspaces",{select:"id,name,kind",id:"eq."+w,limit:"1"});
  if(!Array.isArray(ws)||ws.length!==1)fail(403);
  if(p==="/api/workspace-versions"){
   const versions=await query(s,"document_versions",{select:"id,document_id,version_no,state",workspace_id:"eq."+w,state:"eq.ready",limit:"100"});
   return {workspace:ws[0].id,versions,limited:true};
  }
  const [matters,resources,intakes]=await Promise.all([
   query(s,"matters",{select:"id,title",workspace_id:"eq."+w,order:"created_at.desc",limit:"50"}),
   query(s,"resources",{select:"id,matter_id,kind,title,status,revision",workspace_id:"eq."+w,order:"created_at.desc",limit:"100"}),
   query(s,"matter_intakes",{select:"matter_id,client_name",workspace_id:"eq."+w,order:"matter_id.asc",limit:"100"})]);
  return {workspace:ws[0],matters,resources,intakes,limited:true};
 }
 if(p==="/api/workspace"){
  const [ws,matters,resources,versions,intakes]=await Promise.all([
   query(s,"workspaces",{select:"id,name,kind",id:"eq."+w,limit:"1"}),
   query(s,"matters",{select:"id,title",workspace_id:"eq."+w,order:"created_at.desc",limit:"50"}),
   query(s,"resources",{select:"id,matter_id,kind,title,status,revision",workspace_id:"eq."+w,order:"created_at.desc",limit:"100"}),
   query(s,"document_versions",{select:"id,document_id,version_no,state",workspace_id:"eq."+w,state:"eq.ready",limit:"100"}),
   query(s,"matter_intakes",{select:"matter_id,client_name",workspace_id:"eq."+w,order:"matter_id.asc",limit:"100"})]);
  if(!Array.isArray(ws)||ws.length!==1)fail(403);
  return {workspace:ws[0],matters,resources,versions,intakes,limited:true};
 }
 // Calendar accepts explicit UTC instants only in this local foundation.
 const calendarInstant=v=>{if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/.test(v))fail(400);const x=new Date(v);if(!Number.isFinite(+x)||x.toISOString()!==v)fail(400);return v;};
 const calendarBuffer=v=>{if(!Number.isInteger(v)||v<0||v>120)fail(400);return v;};
 if(p==="/api/worktime-state")return rpc(s,"palma_worktime_state",{p_workspace:w});
 if(p==="/api/worktime-command"){
  if(d.confirmed!==true||!["attendance","activity"].includes(d.kind)||!["start","pause","resume","stop"].includes(d.command)||!Number.isSafeInteger(d.revision)||d.revision<0)fail(400);
  if(d.matter!=null&&(d.kind!=="activity"||d.command!=="start"))fail(400);
  return rpc(s,"palma_worktime_command",{p_workspace:w,p_kind:d.kind,p_command:d.command,p_expected_revision:d.revision,p_request:uuid(d.request),p_matter:d.matter==null?null:uuid(d.matter)});
 }
 if(p==="/api/worktime-sessions")return rpc(s,"palma_worktime_sessions",{p_workspace:w,p_from:calendarInstant(d.start),p_to:calendarInstant(d.end)});
 if(p==="/api/calendar-availability-grants")return rpc(s,"palma_calendar_availability_grants",{p_workspace:w});
 if(p==="/api/calendar-grant-availability"){
  if(d.confirmed!==true||!Number.isInteger(d.days)||d.days<1||d.days>30)fail(400);
  return rpc(s,"palma_calendar_grant_availability",{p_workspace:w,p_viewer:uuid(d.viewer),p_days:d.days});
 }
 if(p==="/api/calendar-revoke-availability"){
  if(d.confirmed!==true)fail(400);
  return rpc(s,"palma_calendar_revoke_availability",{p_workspace:w,p_grant:uuid(d.grant)});
 }
 if(p==="/api/calendar-freebusy"){
  if(!Array.isArray(d.actors)||d.actors.length<1||d.actors.length>10)fail(400);
  const actors=d.actors.map(uuid);if(new Set(actors).size!==actors.length)fail(400);
  return rpc(s,"palma_calendar_freebusy",{p_workspace:w,p_actors:actors,p_start:calendarInstant(d.start),p_end:calendarInstant(d.end)});
 }
 if(p==="/api/calendar-split-preview"||p==="/api/calendar-split-apply"){
  const apply=p==="/api/calendar-split-apply",keys=["workspace","first","second","boundary",...(apply?["request","revision","confirmed"]:[])];
  if(Object.keys(d).length!==keys.length||!keys.every(k=>Object.hasOwn(d,k)))fail(400);
  const args={p_workspace:w,p_first:uuid(d.first),p_second:uuid(d.second),p_boundary:calendarInstant(d.boundary)};
  if(args.p_first===args.p_second)fail(400);
  if(!apply)return rpc(s,"palma_calendar_split_preview",args);
  if(d.confirmed!==true||typeof d.revision!=="string"||!/^[a-f0-9]{64}$/.test(d.revision))fail(400);
  return rpc(s,"palma_calendar_split_apply",{...args,p_request:uuid(d.request),p_revision:d.revision,p_confirmed:true});
 }
 if(p==="/api/calendar-adjust-preview"||p==="/api/calendar-adjust-apply"){
  const apply=p==="/api/calendar-adjust-apply",keys=["workspace","event","mode","start","end",...(apply?["request","revision","confirmed"]:[])];
  if(Object.keys(d).length!==keys.length||!keys.every(k=>Object.hasOwn(d,k))||!["move","resize_start","resize_end"].includes(d.mode))fail(400);
  const args={p_workspace:w,p_event:uuid(d.event),p_mode:d.mode,p_start:calendarInstant(d.start),p_end:calendarInstant(d.end)};
  if(!apply)return rpc(s,"palma_calendar_adjust_preview",args);
  if(d.confirmed!==true||typeof d.revision!=="string"||!/^[a-f0-9]{64}$/.test(d.revision))fail(400);
  return rpc(s,"palma_calendar_adjust_apply",{...args,p_request:uuid(d.request),p_revision:d.revision,p_confirmed:true});
 }
 if(p==="/api/calendar-list")return rpc(s,"palma_calendar_list",{p_workspace:w,p_start:calendarInstant(d.start),p_end:calendarInstant(d.end)});
 if(p==="/api/calendar-preview"||p==="/api/calendar-record"){
  const args={p_workspace:w,p_start:calendarInstant(d.start),p_end:calendarInstant(d.end),p_before:calendarBuffer(d.before),p_after:calendarBuffer(d.after)};
  if(p==="/api/calendar-preview")return rpc(s,"palma_calendar_preview",args);
  if(typeof d.revision!=="string"||!/^[a-f0-9]{64}$/.test(d.revision)||typeof d.acceptOverlap!=="boolean")fail(400);
  return rpc(s,"palma_calendar_record",{...args,p_title:text(d.title,240),p_request:uuid(d.request),p_revision:d.revision,p_accept_overlap:d.acceptOverlap});
 }
 if(p==="/api/calendar-cancel"){
  if(d.confirmed!==true)fail(400);
  return rpc(s,"palma_calendar_cancel",{p_workspace:w,p_event:uuid(d.event)});
 }
 if(p==="/api/deadlines"){
  const m=uuid(d.matter),after=d.after??null;
  if(after!==null&&(typeof after!=="object"||Array.isArray(after)||typeof after.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(after.date)))fail(400);
  const rows=await rpc(s,"palma_list_deadlines",{p_workspace:w,p_matter:m,p_after_date:after?.date??null,p_after_id:after?uuid(after.id):null});
  if(!Array.isArray(rows)||rows.length>51)fail(502);
  const items=rows.slice(0,50),last=items.at(-1);
  return {items,next:rows.length>50?{date:last.due_date,id:last.id}:null};
 }
 if(p==="/api/record-deadline"){
  if(typeof d.due!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d.due))fail(400);
  return rpc(s,"palma_record_deadline",{p_workspace:w,p_matter:uuid(d.matter),p_title:text(d.title,240),p_due:d.due,p_source:text(d.source,500),p_request:uuid(d.request)});
 }
 if(p==="/api/verify-deadline"){
  if(d.confirmed!==true)fail(400);
  return rpc(s,"palma_verify_deadline",{p_workspace:w,p_matter:uuid(d.matter),p_deadline:uuid(d.deadline)});
 }
 if(p==="/api/create-client-matter")return rpc(s,"palma_create_client_matter",{p_workspace:w,p_title:text(d.title,240),p_client_name:text(d.clientName,160),p_request:uuid(d.request)});
 if(p==="/api/create-matter")return rpc(s,"palma_create_matter",{p_workspace:w,p_title:text(d.title,240)});
 if(p==="/api/create-task")return rpc(s,"palma_create_resource",{p_workspace:w,p_matter:uuid(d.matter),p_kind:"task",p_title:text(d.title,240),p_assignee:s.actor});
 if(p==="/api/create-document")return rpc(s,"palma_create_resource",{p_workspace:w,p_matter:uuid(d.matter),p_kind:"document",p_title:text(d.title,240),p_assignee:null});
 if(p==="/api/matter-summary"){
  if(d.confirmed!==true)fail(400);
  return rpc(s,"palma_export_matter_summary",{p_workspace:w,p_matter:uuid(d.matter)});
 }
 if(p==="/api/professional-events")return rpc(s,"palma_list_professional_events",{p_workspace:w,p_matter:uuid(d.matter)});
 if(p==="/api/case-activity")return rpc(s,"palma_list_case_activity",{p_workspace:w,p_matter:uuid(d.matter)});
 if(p==="/api/audit-explorer"){
  const c=d.category??"all",after=d.before??null;
  if(!["all","capture","export","tasks","resources","review"].includes(c))fail(400);
  if(after!==null&&(typeof after!=="object"||Array.isArray(after)||typeof after.at!=="string"||after.at.length>64||!Number.isFinite(Date.parse(after.at))||typeof after.id!=="string"||after.id.length>64))fail(400);
  return rpc(s,"palma_explore_case_activity",{p_workspace:w,p_matter:uuid(d.matter),p_category:c,p_before:after?.at??null,p_before_id:after?.id??null});
 }
 if(p==="/api/native-capture-report"){
  if(!["android_callback_report","ios_callback_report"].includes(d.source)||typeof d.reportedAt!=="string"||d.reportedAt.length>40||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$/.test(d.reportedAt)||!Number.isFinite(Date.parse(d.reportedAt)))fail(400);
  return rpc(s,"palma_ingest_capture_report",{p_workspace:w,p_matter:d.matter===null?null:uuid(d.matter),p_request:uuid(d.request),p_source:d.source,p_reported_at:d.reportedAt});
 }
 if(p==="/api/unassigned-capture-reports")return rpc(s,"palma_list_unassigned_capture_reports",{p_workspace:w});
 // P0 review: authenticated user JWT, no model execution or external action.
 if(p==="/api/evidence-reader"){
  if(!["scan","read"].includes(d.mode)||!Number.isSafeInteger(d.block)||d.block<1||d.block>10000||!Number.isSafeInteger(d.offset)||d.offset<1||d.offset>6291456)fail(400);
  return rpc(s,"palma_evidence_reader",{p_workspace:w,p_version:uuid(d.version),p_mode:d.mode,p_block:d.block,p_offset:d.offset});
 }
 if(p==="/api/review-source-block"){
  if(!Number.isSafeInteger(d.block)||d.block<1||d.block>10000)fail(400);
  return rpc(s,"palma_review_source_block",{p_workspace:w,p_version:uuid(d.version),p_block:d.block});
 }
 if(p==="/api/create-review"){
  if(!Array.isArray(d.claims)||d.claims.length<1||d.claims.length>8)fail(400);
  return rpc(s,"palma_create_review_revision",{p_workspace:w,p_version:uuid(d.version),p_request:uuid(d.request),p_claims:d.claims,p_previous:d.previous==null?null:uuid(d.previous)});
 }
 if(p==="/api/review-inbox"){
  const before=d.before??null;
  if(before!==null&&(typeof before!=="object"||Array.isArray(before)||typeof before.at!=="string"||before.at.length>64||!Number.isFinite(Date.parse(before.at))))fail(400);
  return rpc(s,"palma_review_inbox",{p_workspace:w,p_before:before?.at??null,p_before_id:before===null?null:uuid(before.id)});
 }
 if(p==="/api/list-reviews")return rpc(s,"palma_list_review_revisions",{p_workspace:w,p_version:uuid(d.version)});
 if(p==="/api/get-review")return rpc(s,"palma_get_review_revision",{p_workspace:w,p_revision:uuid(d.revision)});
 if(p==="/api/review-anchor"){
  if(!Number.isSafeInteger(d.claim)||d.claim<1||d.claim>8)fail(400);
  return rpc(s,"palma_get_review_anchor",{p_workspace:w,p_revision:uuid(d.revision),p_claim:d.claim});
 }
 if(p==="/api/review-decision"){
  if(!Number.isSafeInteger(d.claim)||d.claim<1||d.claim>8||!Number.isSafeInteger(d.seq)||d.seq<0||d.seq>99||!["accept","correct","reject","needs_source","defer"].includes(d.decision)||typeof d.digest!=="string"||! /^[a-f0-9]{64}$/.test(d.digest))fail(400);
  return rpc(s,"palma_decide_review_claim",{p_workspace:w,p_revision:uuid(d.revision),p_claim:d.claim,p_expected_seq:d.seq,p_decision:d.decision,p_digest:d.digest});
 }
 if(p==="/api/complete-review"){
  if(d.confirmed!==true||typeof d.digest!=="string"||! /^[a-f0-9]{64}$/.test(d.digest))fail(400);
  return rpc(s,"palma_complete_review",{p_workspace:w,p_revision:uuid(d.revision),p_digest:d.digest});
 }
 if(p==="/api/document-evidence")return rpc(s,"palma_document_evidence",{p_workspace:w,p_version:uuid(d.version)});
 if(p==="/api/capture-policy")return rpc(s,"palma_capture_policy",{p_workspace:w});
 if(p==="/api/request-capture-exception"){
  if(d.acknowledged!==true)fail(400);
  return rpc(s,"palma_request_capture_exception",{p_workspace:w});
 }
 if(p==="/api/confirm-capture-exception"){
  if(d.confirmed!==true)fail(400);
  return rpc(s,"palma_confirm_capture_exception",{p_workspace:w,p_exception:uuid(d.exception)});
 }
 if(p==="/api/revoke-capture-exception")return rpc(s,"palma_revoke_capture_exception",{p_workspace:w});
 if(p==="/api/preview-original-export")return rpc(s,"palma_preview_original_export",{p_workspace:w,p_version:uuid(d.version)});
 if(p==="/api/prepare-inbox-filing"){
  if(d.confirmed!==true)fail(400);
  return rpc(s,"palma_prepare_inbox_filing",{p_workspace:w,p_request:uuid(d.request),p_document:uuid(d.document)});
 }
 if(p==="/api/get-inbox-filing")return rpc(s,"palma_get_inbox_filing",{p_workspace:w,p_request:uuid(d.request)});
 if(p==="/api/prepare-inbox"){
  if(!uploadMimes.has(d.mime)||!Number.isSafeInteger(d.bytes)||d.bytes<1||d.bytes>MAX_UPLOAD)fail(400);
  return rpc(s,"palma_prepare_inbox",{p_workspace:w,p_request:uuid(d.request),p_label:text(d.label,240),p_mime:d.mime,p_bytes:d.bytes});
 }
 if(p==="/api/get-inbox")return rpc(s,"palma_get_inbox",{p_workspace:w,p_request:uuid(d.request)});
 if(p==="/api/list-inbox")return rpc(s,"palma_list_inbox",{p_workspace:w});
 if(p==="/api/finish-inbox")return rpc(s,"palma_finish_inbox",{p_workspace:w,p_request:uuid(d.request)});
 if(p==="/api/prepare-capture"){
  if(!uploadMimes.has(d.mime)||!Number.isSafeInteger(d.bytes)||d.bytes<1||d.bytes>MAX_UPLOAD)fail(400);
  return rpc(s,"palma_prepare_capture",{p_workspace:w,p_document:uuid(d.document),p_request:uuid(d.request),p_mime:d.mime,p_bytes:d.bytes});
 }
 if(p==="/api/get-capture")return rpc(s,"palma_get_capture",{p_workspace:w,p_request:uuid(d.request)});
 if(p==="/api/list-captures")return rpc(s,"palma_list_captures",{p_workspace:w});
 if(p==="/api/finish-capture")return rpc(s,"palma_finish_capture",{p_workspace:w,p_request:uuid(d.request)});
 if(p==="/api/reserve-version"){
  if(!uploadMimes.has(d.mime)||!Number.isSafeInteger(d.bytes)||d.bytes<1||d.bytes>MAX_UPLOAD)fail(400);
  const rows=await rpc(s,"palma_reserve_version",{p_workspace:w,p_document:uuid(d.document),p_mime:d.mime,p_bytes:d.bytes});
  if(!Array.isArray(rows)||rows.length!==1)fail(502);
  return {version:uuid(rows[0].version_id),number:rows[0].version_no,expires:rows[0].expires_at};
 }
 if(p==="/api/version-status"){
  const r=await reservation(s,w,uuid(d.version));
  return {version:r.id,state:r.state,mime:r.mime_type,bytes:r.expected_bytes};
 }
 if(p==="/api/finalize-version"){
  const v=uuid(d.version),r=await reservation(s,w,v);
  if(r.uploader_id!==s.actor)fail(403);
  const accepted=await rpc(s,"palma_finalize_version",{p_version:v});
  if(typeof accepted!=="boolean")fail(502);
  return {version:v,state:"quarantined"};
 }
 if(p==="/api/search")return rpc(s,"palma_search_workspace",{p_workspace:w,p_query:text(d.query,120)});
 if(p==="/api/task-history")return rpc(s,"palma_task_history",{p_workspace:w});
 if(p==="/api/task-action"){
  if(!["complete","undo","redo"].includes(d.command)||!Number.isSafeInteger(d.revision)||d.revision<0)fail(400);
  if(d.command==="complete"&&d.parent!=null)fail(400);
  return rpc(s,"palma_task_action",{p_workspace:w,p_resource:uuid(d.task),p_operation:uuid(d.operation),p_command:d.command,p_expected_revision:d.revision,p_parent:d.command==="complete"?null:uuid(d.parent)});
 }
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
  if(p==="/api/original-export"){await originalExport(req,res,await body(req));return;}
  const result=p==="/api/upload-version"||p==="/api/upload-inbox"?await upload(req,res,p==="/api/upload-inbox"):await dispatch(req,res,p,await body(req,p==="/api/brand-stage"?710000:["/api/letterhead-save","/api/letterhead-named-save"].includes(p)?36000:["/api/office-profile-save","/api/branch-profile-save"].includes(p)?18000:p==="/api/sign-draft-save"?112000:8192));reply(res,200,result);
 }catch(e){if(!res.headersSent)reply(res,e instanceof HttpError?e.status:500,{error:"request_failed"});else res.end();}
});
server.requestTimeout=20000;server.headersTimeout=10000;server.maxHeadersCount=64;
server.listen(PORT,HOST,()=>console.log("Palma connected preview listening on "+ORIGIN+" (local synthetic data only)"));
