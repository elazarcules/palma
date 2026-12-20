import {generateAuthenticationOptions,verifyAuthenticationResponse,generateRegistrationOptions,verifyRegistrationResponse} from "@simplewebauthn/server";

// Server-only adapter. rpc(name,args) is a trusted service-role RPC transport
// which throws on any database error. ctx is built from verified session and
// server ACL, NEVER the request body. This module is not an HTTP endpoint.
export function makeDurableIdentity({rpID,origin,rpc}){
 const u=new URL(origin);
 if(u.protocol!=="https:"||u.origin!==origin||!(u.hostname===rpID||u.hostname.endsWith("."+rpID)))throw Error("invalid RP configuration");
 const uuid=s=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
 function context(c){
  if(!c||c.authenticated!==true||c.sessionRevoked!==false||!uuid(c.actor)||!uuid(c.sessionId))throw Error("verification unavailable");
  return {p_actor:c.actor,p_session:c.sessionId};
 }
 const invoke=(name,c,extra={})=>rpc(name,{...context(c),...extra});
 async function active(c){
  const rows=await invoke("palma_active_credentials",c);
  if(!Array.isArray(rows)||rows.length>64)throw Error("verification unavailable");
  return rows;
 }
 function target(p){
  if(!p||!uuid(p.workspace)||!uuid(p.resource)||typeof p.email!=="string"||p.email.length>254||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email.trim())||!["read","complete"].includes(p.action)||
    !Number.isInteger(p.days)||p.days<1||p.days>30)throw Error("invalid share target");
  return {p_workspace:p.workspace,p_resource:p.resource,p_email:p.email.trim().toLowerCase(),p_action:p.action,p_days:p.days};
 }
 return {
  async beginShare(c,p){
   context(c);if(c.authorized!==true)throw Error("verification unavailable");
   const t=target(p),rows=await active(c);if(!rows.length)throw Error("verification unavailable");
   const options=await generateAuthenticationOptions({rpID,userVerification:"required",timeout:60000,allowCredentials:rows.map(x=>({id:x.id}))});
   const id=await invoke("palma_begin_share_challenge",c,{...t,p_challenge:options.challenge,p_credentials:rows.map(x=>x.id)});
   return {id,options};
  },
  async finishShare(c,id,response){
   context(c);if(c.authorized!==true||!uuid(id))throw Error("verification unavailable");
   const challenge=await invoke("palma_take_share_challenge",c,{p_id:id});
   if(!response||!challenge.credential_ids.includes(response.id))throw Error("verification unavailable");
   const row=(await active(c)).find(x=>x.id===response.id);
   if(!row)throw Error("verification unavailable");
   const counter=Number(row.counter);
   if(!Number.isSafeInteger(counter)||counter<0||counter>4294967295)throw Error("invalid stored counter");
   const v=await verifyAuthenticationResponse({response,expectedChallenge:challenge.challenge,expectedOrigin:origin,expectedRPID:rpID,
    requireUserVerification:true,credential:{id:row.id,publicKey:new Uint8Array(Buffer.from(row.public_key_hex,"hex")),counter}});
   if(!v.verified||v.authenticationInfo.userVerified!==true||v.authenticationInfo.credentialID!==row.id)throw Error("verification unavailable");
   const proofId=await invoke("palma_finish_share_challenge",c,{p_id:id,p_credential:row.id,p_old_counter:counter,p_new_counter:v.authenticationInfo.newCounter});
   return {proofId};
  },
  async beginEnrollment(c,approvalId){
   context(c);if(!uuid(approvalId))throw Error("enrollment unavailable");
   const rows=await active(c);
   const options=await generateRegistrationOptions({rpName:"Palma",rpID,userName:c.actor,userID:new TextEncoder().encode(c.actor),
    attestationType:"none",timeout:60000,authenticatorSelection:{residentKey:"required",userVerification:"required"},
    excludeCredentials:rows.map(x=>({id:x.id}))});
   await invoke("palma_prepare_enrollment",c,{p_approval:approvalId,p_challenge:options.challenge});
   return options;
  },
  async finishEnrollment(c,approvalId,response){
   context(c);if(!uuid(approvalId))throw Error("enrollment unavailable");
   const challenge=await invoke("palma_take_enrollment",c,{p_approval:approvalId});
   const v=await verifyRegistrationResponse({response,expectedChallenge:challenge,expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true});
   if(!v.verified||!v.registrationInfo||v.registrationInfo.userVerified!==true)throw Error("enrollment unavailable");
   const k=v.registrationInfo.credential;
   return invoke("palma_finish_enrollment",c,{p_approval:approvalId,p_credential:k.id,p_key_hex:Buffer.from(k.publicKey).toString("hex"),p_counter:k.counter});
  }
 };
}
