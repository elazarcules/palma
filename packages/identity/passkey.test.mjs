import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync,createHash,randomBytes,sign} from "node:crypto";
import {ChallengeStore,makeVerifier} from "./passkey.mjs";
const origin="https://app.example.invalid",rpID="app.example.invalid";
const h=b=>createHash("sha256").update(b).digest();
const b64=b=>Buffer.from(b).toString("base64url");
const ctx={actor:"synthetic",sessionId:"session",binding:"canonical share operation",authenticated:true,authorized:true,sessionRevoked:false};
// Virtual ES256 authenticator ONLY for synthetic test assertions. Production
// signature verification is delegated entirely to SimpleWebAuthn.
function fixture(){
  const {publicKey,privateKey}=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  const jwk=publicKey.export({format:"jwk"});
  // CBOR COSE_Key {1:2,3:-7,-1:1,-2:x,-3:y}, fixed P-256 test key.
  const cose=Buffer.concat([Buffer.from("a5010203262001215820","hex"),Buffer.from(jwk.x,"base64url"),Buffer.from("225820","hex"),Buffer.from(jwk.y,"base64url")]);
  const id=b64(randomBytes(32));let counter=0,active=true,now=1000;
  const record=()=>({id,publicKey:new Uint8Array(cose),counter});
  const credentials={listActive:async a=>active&&a===ctx.actor?[record()]:[],getActive:async(a,k)=>active&&a===ctx.actor&&k===id?record():null,
    updateCounter:async(a,k,old,next)=>{if(!active||a!==ctx.actor||k!==id||old!==counter)return false;counter=next;return true;}};
  const v=makeVerifier({rpID,origin,store:new ChallengeStore(()=>now),credentials,clock:()=>now});
  function response(challenge,{o=origin,flags=5,rp=rpID,ctr=1,wrong=false}={}){
    const client=Buffer.from(JSON.stringify({type:"webauthn.get",challenge,origin:o,crossOrigin:false}));
    const n=Buffer.alloc(4);n.writeUInt32BE(ctr);
    const ad=Buffer.concat([h(rp),Buffer.from([flags]),n]);
    const signature=sign("sha256",Buffer.concat([ad,h(client)]),privateKey);
    if(wrong)signature[signature.length-1]^=1;
    return {id,rawId:id,type:"public-key",clientExtensionResults:{},response:{clientDataJSON:b64(client),authenticatorData:b64(ad),signature:b64(signature)}};
  }
  return {v,response,expire:()=>now+=60001,revoke:()=>active=false};
}
test("real signed assertion, exact origin/RP/challenge and UV",async()=>{const f=fixture(),b=await f.v.begin(ctx);const result=await f.v.finish(ctx,b.id,f.response(b.options.challenge));assert.equal(result.assurance,"user_verified");assert.equal(result.binding,ctx.binding);});
for(const [name,opts] of [["wrong origin",{o:"https://attacker.example"}],["wrong RP",{rp:"attacker.example"}],["no UV",{flags:1}],["bad signature",{wrong:true}]]){
 test(name+" rejected",async()=>{const f=fixture(),b=await f.v.begin(ctx);await assert.rejects(f.v.finish(ctx,b.id,f.response(b.options.challenge,opts)));});
}
test("wrong challenge rejected",async()=>{const f=fixture(),b=await f.v.begin(ctx);await assert.rejects(f.v.finish(ctx,b.id,f.response(b64(randomBytes(32)))));});
test("challenge single use",async()=>{const f=fixture(),b=await f.v.begin(ctx),r=f.response(b.options.challenge);await f.v.finish(ctx,b.id,r);await assert.rejects(f.v.finish(ctx,b.id,r));});
test("expired challenge rejected",async()=>{const f=fixture(),b=await f.v.begin(ctx);f.expire();await assert.rejects(f.v.finish(ctx,b.id,f.response(b.options.challenge)));});
test("changed action, session or actor rejected",async()=>{const f=fixture(),b=await f.v.begin(ctx);for(const k of ["actor","sessionId","binding"])await assert.rejects(f.v.finish({...ctx,[k]:"changed"},b.id,f.response(b.options.challenge)));});
test("revoked credential rejected",async()=>{const f=fixture(),b=await f.v.begin(ctx);f.revoke();await assert.rejects(f.v.finish(ctx,b.id,f.response(b.options.challenge)));});
test("unauthorized context rejected before challenge",async()=>{const f=fixture();await assert.rejects(f.v.begin({...ctx,authorized:false}));});
