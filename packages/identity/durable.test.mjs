import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync,createHash,randomBytes,sign} from "node:crypto";
import {makeDurableIdentity} from "./durable.mjs";
const rpID="app.example.invalid",origin="https://"+rpID;
const ids=Array.from({length:5},(_,i)=>"40000000-0000-0000-0000-"+String(i+1).padStart(12,"0"));
const ctx={actor:ids[0],sessionId:ids[1],authenticated:true,authorized:true,sessionRevoked:false};
const target={workspace:ids[2],resource:ids[3],email:"GUEST@example.invalid",action:"read",days:7};
const hash=x=>createHash("sha256").update(x).digest();
const b64=x=>Buffer.from(x).toString("base64url");
function fixture(){
 const {publicKey,privateKey}=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
 const jwk=publicKey.export({format:"jwk"});
 const cose=Buffer.concat([Buffer.from("a5010203262001215820","hex"),Buffer.from(jwk.x,"base64url"),Buffer.from("225820","hex"),Buffer.from(jwk.y,"base64url")]);
 const credential=b64(randomBytes(32)),calls=[];let saved=null,taken=false,revoked=false;
 // SQL transport is a stub; signatures are real synthetic ES256 assertions.
 async function rpc(name,args){
  calls.push({name,args});
  assert.equal(args.p_actor,ctx.actor);assert.equal(args.p_session,ctx.sessionId);
  if(name==="palma_active_credentials")return revoked?[]:[{id:credential,public_key_hex:cose.toString("hex"),counter:0}];
  if(["palma_begin_share_challenge","palma_begin_office_invite_challenge"].includes(name)){saved=args;return ids[4];}
  if(["palma_take_share_challenge","palma_take_office_invite_challenge"].includes(name)){if(taken)throw Error("used");taken=true;return {challenge:saved.p_challenge,credential_ids:[credential]};}
  if(["palma_finish_share_challenge","palma_finish_office_invite_challenge"].includes(name))return "synthetic-proof";
  if(name==="palma_prepare_enrollment")throw Error("approval required");
  throw Error("unexpected RPC");
 }
 const v=makeDurableIdentity({rpID,origin,rpc});
 function response(challenge,flags=5){
  const client=Buffer.from(JSON.stringify({type:"webauthn.get",challenge,origin,crossOrigin:false}));
  const n=Buffer.alloc(4);n.writeUInt32BE(1);const ad=Buffer.concat([hash(rpID),Buffer.from([flags]),n]);
  return {id:credential,rawId:credential,type:"public-key",clientExtensionResults:{},response:{clientDataJSON:b64(client),authenticatorData:b64(ad),signature:b64(sign("sha256",Buffer.concat([ad,hash(client)]),privateKey))}};
 }
 return {v,response,calls,revoke:()=>revoked=true};
}
test("durable adapter binds normalized share and verifies actual signature before proof RPC",async()=>{
 const f=fixture(),b=await f.v.beginShare(ctx,target);
 assert.equal(f.calls[1].args.p_email,"guest@example.invalid");
 const r=await f.v.finishShare(ctx,b.id,f.response(b.options.challenge));
 assert.equal(r.proofId,"synthetic-proof");
 assert.deepEqual(f.calls.map(x=>x.name),["palma_active_credentials","palma_begin_share_challenge","palma_take_share_challenge","palma_active_credentials","palma_finish_share_challenge"]);
 assert.equal(f.calls.at(-1).args.p_new_counter,1);
 await assert.rejects(f.v.finishShare(ctx,b.id,f.response(b.options.challenge)));
});
test("invalid challenge or UV does not mint proof",async()=>{
 for(const [challenge,flags] of [["other",5],[null,1]]){
  const f=fixture(),b=await f.v.beginShare(ctx,target);
  await assert.rejects(f.v.finishShare(ctx,b.id,f.response(challenge||b.options.challenge,flags)));
  assert.equal(f.calls.some(x=>x.name==="palma_finish_share_challenge"),false);
 }
});
test("revoked credential cannot mint proof",async()=>{
 const f=fixture(),b=await f.v.beginShare(ctx,target);f.revoke();
 await assert.rejects(f.v.finishShare(ctx,b.id,f.response(b.options.challenge)));
 assert.equal(f.calls.some(x=>x.name==="palma_finish_share_challenge"),false);
});
test("registration options are not returned without separate approval",async()=>{
 const f=fixture();await assert.rejects(f.v.beginEnrollment(ctx,ids[4]));
 assert.equal(f.calls.at(-1).name,"palma_prepare_enrollment");
});
test("unauthorized share does not access RPC transport",async()=>{
 const f=fixture();await assert.rejects(f.v.beginShare({...ctx,authorized:false},target));assert.equal(f.calls.length,0);
});

test("office invitation uses shared real signature verification with distinct binding",async()=>{
 const f=fixture(),b=await f.v.beginOfficeInvite(ctx,{workspace:ids[2],email:"NEW@example.invalid",role:"lawyer"});
 assert.equal(f.calls[1].args.p_email,"new@example.invalid");
 assert.equal(f.calls[1].args.p_role,"lawyer");
 assert.equal((await f.v.finishOfficeInvite(ctx,b.id,f.response(b.options.challenge))).proofId,"synthetic-proof");
 assert.equal(f.calls.at(-1).name,"palma_finish_office_invite_challenge");
 await assert.rejects(f.v.finishOfficeInvite(ctx,b.id,f.response(b.options.challenge)));
});
test("office invitation rejects privilege elevation and invalid user verification",async()=>{
 const f=fixture();
 await assert.rejects(f.v.beginOfficeInvite(ctx,{workspace:ids[2],email:"new@example.invalid",role:"owner"}));
 assert.equal(f.calls.length,0);
 const b=await f.v.beginOfficeInvite(ctx,{workspace:ids[2],email:"new@example.invalid",role:"staff"});
 await assert.rejects(f.v.finishOfficeInvite(ctx,b.id,f.response(b.options.challenge,1)));
 assert.equal(f.calls.some(x=>x.name==="palma_finish_office_invite_challenge"),false);
});
