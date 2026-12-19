import {generateAuthenticationOptions,verifyAuthenticationResponse} from "@simplewebauthn/server";
import {randomUUID} from "node:crypto";

// Server-only reference adapter. The store/session/authorization integrations
// are mandatory. No client-provided identity, proof or credential object.
// This in-memory implementation is for single-process synthetic tests only.
export class ChallengeStore {
  #pending=new Map();
  constructor(clock=()=>Date.now()){this.clock=clock;}
  put(record){
    for(const [id,r] of this.#pending)if(r.expiresAt<=this.clock())this.#pending.delete(id);
    if(this.#pending.size>=1000)throw Error("challenge capacity");
    this.#pending.set(record.id,structuredClone(record));
  }
  take(id,context){
    const r=this.#pending.get(id);
    if(!r||r.expiresAt<=this.clock()||r.actor!==context.actor||r.sessionId!==context.sessionId||
      r.binding!==context.binding)throw Error("verification unavailable");
    // Atomic in one JS process, before any async verification. Distributed
    // implementation must use a database CAS/DELETE RETURNING.
    this.#pending.delete(id);return r;
  }
}
function checkContext(ctx){
  if(!ctx||ctx.authenticated!==true||ctx.authorized!==true||ctx.sessionRevoked!==false||
    ![ctx.actor,ctx.sessionId,ctx.binding].every(v=>typeof v==="string"&&v.length>0&&v.length<=4096))
    throw Error("verification unavailable");
}
export function makeVerifier({rpID,origin,store,credentials,clock=()=>Date.now()}){
  // This configuration is fixed by deployment, not supplied by browser.
  const u=new URL(origin);
  if(u.protocol!=="https:"||u.origin!==origin||!(u.hostname===rpID||u.hostname.endsWith("."+rpID)))throw Error("invalid RP configuration");
  return {
    async begin(ctx){
      checkContext(ctx);
      const rows=await credentials.listActive(ctx.actor);
      if(!rows.length||rows.length>64)throw Error("verification unavailable");
      const options=await generateAuthenticationOptions({rpID,allowCredentials:rows.map(c=>({id:c.id})),userVerification:"required",timeout:60000});
      const id=randomUUID();
      store.put({id,actor:ctx.actor,sessionId:ctx.sessionId,binding:ctx.binding,challenge:options.challenge,
        credentialIds:rows.map(c=>c.id),expiresAt:clock()+60000});
      return {id,options};
    },
    async finish(ctx,id,response){
      checkContext(ctx);
      const c=store.take(id,ctx);
      if(!response||!c.credentialIds.includes(response.id))throw Error("verification unavailable");
      const credential=await credentials.getActive(ctx.actor,response.id);
      if(!credential||credential.id!==response.id)throw Error("verification unavailable");
      let v;
      try{
        v=await verifyAuthenticationResponse({response,expectedChallenge:c.challenge,expectedOrigin:origin,
          expectedRPID:rpID,credential:{id:credential.id,publicKey:credential.publicKey,counter:credential.counter},
          requireUserVerification:true});
      }catch{throw Error("verification unavailable");}
      if(!v.verified||v.authenticationInfo.userVerified!==true||
        v.authenticationInfo.credentialID!==credential.id||clock()>=c.expiresAt)throw Error("verification unavailable");
      // Must atomically update only an active credential with expected counter.
      // No attestation of biometric-only or separate-device assurance is inferred.
      if(!await credentials.updateCounter(ctx.actor,credential.id,credential.counter,v.authenticationInfo.newCounter))
        throw Error("verification unavailable");
      return {challengeId:c.id,actor:c.actor,sessionId:c.sessionId,binding:c.binding,
        verifiedAt:clock(),assurance:"user_verified"};
    }
  };
}
