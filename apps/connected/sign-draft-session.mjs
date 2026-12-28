// Memory-only client draft session. The API remains the authorization boundary.
const copy=x=>structuredClone(x);
const uuid=x=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const digest=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
export function createDraftSession(scope,makeId){
 let draft=null,revision=0,layout=null,baseline=null,pending=null,conflict=false,closed=false;
 const ensure=()=>{if(closed)throw Error("Closed scope");};
 const dirty=()=>layout!==null&&JSON.stringify(layout)!==baseline;
 return Object.freeze({
  view(){return {draft,revision,layout:copy(layout),dirty:dirty(),uncertain:pending!==null,conflict,closed};},
  start(value){ensure();if(dirty()||pending)throw Error("Unsaved draft");draft=null;revision=0;layout=copy(value);baseline=null;conflict=false;},
  load(r){ensure();if(dirty()||pending)throw Error("Unsaved draft");const p=r?.payload;
   if(r?.status!=="saved"||r.signable!==false||p?.signable!==false||p.schema!=="palma.sign.durable-draft.v1"||!uuid(r.draft)||p.draft!==r.draft||p.workspace!==scope.workspace||p.matter!==scope.matter||p.sourceVersion!==scope.version||!digest(p.documentSha256)||!digest(r.draftDigest)||!Number.isSafeInteger(r.revision)||r.revision<1||r.revision>1000000||p.revision!==r.revision||!Array.isArray(p.layout?.recipients)||!Array.isArray(p.layout?.fields))throw Error("Invalid draft");
   draft=r.draft;revision=r.revision;layout=copy(p.layout);baseline=JSON.stringify(layout);conflict=false;},
  edit(value){ensure();if(!layout||pending)throw Error("Unconfirmed operation");layout=copy(value);},
  request(){ensure();if(conflict)throw Error("Revision conflict");if(pending)return copy(pending);if(!dirty())throw Error("No changes");pending={...scope,draft,expected:revision,operation:makeId(),layout:copy(layout)};return copy(pending);},
  accept(r){ensure();if(!pending)throw Error("No pending save");
   if(r?.status==="conflict"&&r.signable===false){pending=null;conflict=true;return;}
   if(r?.status!=="saved"||r.signable!==false||!uuid(r.draft)||!digest(r.draftDigest)||r.revision!==pending.expected+1||(pending.draft!==null&&pending.draft!==r.draft)||typeof r.replayed!=="boolean")throw Error("Unconfirmed receipt");
   draft=r.draft;revision=r.revision;baseline=JSON.stringify(pending.layout);pending=null;conflict=false;
  },
  discard(){ensure();if(pending)throw Error("Unconfirmed operation");draft=null;revision=0;layout=null;baseline=null;conflict=false;},
  close(){closed=true;draft=null;revision=0;layout=null;baseline=null;pending=null;conflict=false;}
 });
}
