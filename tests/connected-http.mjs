// Run against a disposable LOCAL Supabase stack only. Admin key is fixture-only.
import assert from "node:assert/strict";
import {reviewPreparation} from "../packages/sign/preparation-review.mjs";
import {execFileSync,spawn} from "node:child_process";
import {randomBytes,randomUUID,createHash} from "node:crypto";
const info=execFileSync("supabase",["status","-o","env"],{encoding:"utf8"});
function val(k){const match=info.match(new RegExp("^"+k+"=(.*)$","m"));if(!match)throw Error("Missing local key "+k);return match[1].trim().replace(/^"|"$/g,"");}
const anon=val("ANON_KEY"),admin=val("SERVICE_ROLE_KEY"),origin="http://127.0.0.1:4174";
const child=spawn(process.execPath,["apps/connected/server.mjs"],{env:{PATH:process.env.PATH,PALMA_LOCAL_ANON_KEY:anon},stdio:["ignore","ignore","ignore"]});
async function call(path,p={},cookie="",o=origin){
 let r=await fetch(origin+path,{method:"POST",headers:{"Content-Type":"application/json",Origin:o,Cookie:cookie},body:JSON.stringify(p)});
 return {status:r.status,data:await r.json(),cookie:r.headers.get("set-cookie")?.split(";")[0]};
}
async function fixture(){
 let email="palma-"+randomBytes(8).toString("hex")+"@example.invalid",password=randomBytes(24).toString("hex");
 const r=await fetch("http://127.0.0.1:54321/auth/v1/admin/users",{method:"POST",headers:{apikey:admin,Authorization:"Bearer "+admin,"Content-Type":"application/json"},body:JSON.stringify({email,password,email_confirm:true})});
 assert.equal(r.ok,true,"fixture account creation failed");return {email,password};
}
try{
 let ready=false;for(let i=0;i<30;i++){try{ready=(await fetch(origin)).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 assert.ok(ready,"local gateway not ready");
 for(const asset of ["brand.css","mark-24.svg","wordmark-he.svg","wordmark-en.svg"]){const r=await fetch(origin+"/packages/design-system/"+asset);assert.equal(r.status,200,asset);assert.match(r.headers.get("content-type"),asset.endsWith(".css")?/text\/css/:/image\/svg\+xml/);}
 assert.equal((await call("/api/workspaces")).status,401);
 assert.equal((await call("/api/workspaces",{},"","http://evil.invalid")).status,403);
 const a=await call("/api/login",await fixture()),b=await call("/api/login",await fixture());
 assert.equal(a.status,200);assert.equal(b.status,200);assert.ok(a.cookie&&b.cookie&&a.cookie!==b.cookie);
 assert.equal("access_token" in a.data,false);
 const ws=await call("/api/workspaces",{},a.cookie);assert.equal(ws.status,200);assert.equal(ws.data.length,1);
 const w=ws.data[0].id;
 assert.equal((await call("/api/team-page",{workspace:w},a.cookie)).status,403);
 const firm=await call("/api/create-workspace",{name:"Synthetic firm"},a.cookie);assert.equal(firm.status,200);
 const team=await call("/api/team-page",{workspace:firm.data},a.cookie);
 assert.equal(team.status,200);assert.equal(team.data.items.length,1);assert.equal(team.data.items[0].role,"owner");assert.equal(team.data.next,null);
 assert.equal((await call("/api/team-page",{workspace:firm.data},b.cookie)).status,403);
 // Finance grant fixtures: provision only in the disposable local database.
 const entity=randomUUID();
 execFileSync("psql",["postgresql://postgres:postgres@127.0.0.1:54322/postgres","-v","ON_ERROR_STOP=1","-c","insert into palma_private.finance_entities(id,workspace_id,label) values ('"+entity+"','"+firm.data+"','Synthetic billing entity'); insert into palma_private.finance_terms_grants(workspace_id,entity_id,actor,permission) values ('"+firm.data+"','"+entity+"','"+a.data.actor+"','edit');"],{stdio:"ignore"});
 const entities=await call("/api/finance-entities",{workspace:firm.data,after:null},a.cookie);assert.equal(entities.status,200);assert.equal(entities.data.length,1);assert.equal(entities.data[0].id,entity);
 assert.equal((await call("/api/finance-entities",{workspace:firm.data,after:null},b.cookie)).status,403);
 const terms={currency:"ILS",items:[{level:"default",key:"default",rate:60000,unit:6,rounding:"up"}]};
 const draft={workspace:firm.data,entity,object:null,operation:randomUUID(),expected:0,kind:"rate-card",title:"Synthetic rate",from:"2026-12-27",until:null,terms};
 const saved=await call("/api/finance-save",draft,a.cookie);assert.equal(saved.status,200);assert.equal(saved.data.state,"draft");assert.equal(saved.data.postable,false);
 const replay=await call("/api/finance-save",draft,a.cookie);assert.equal(replay.data.replayed,true);assert.equal(replay.data.object,saved.data.object);
 const update={...draft,object:saved.data.object,operation:randomUUID(),expected:1,terms:{currency:"ILS",items:[{...terms.items[0],rate:65000}]}};
 assert.equal((await call("/api/finance-save",update,a.cookie)).data.version,2);
 assert.equal((await call("/api/finance-save",{...update,operation:randomUUID()},a.cookie)).data.status,"conflict");
 const h=await call("/api/finance-history",{workspace:firm.data,entity,object:saved.data.object,before:null},a.cookie);assert.equal(h.status,200);assert.deepEqual(h.data.map(v=>v.terms.items[0].rate),[65000,60000]);
 const exactRate=await call("/api/finance-term-version",{workspace:firm.data,entity,object:saved.data.object,version:1},a.cookie);assert.equal(exactRate.status,200);assert.equal(exactRate.data.terms.items[0].rate,60000);
 assert.equal((await call("/api/finance-term-version",{workspace:firm.data,entity,object:saved.data.object,version:1},b.cookie)).status,403);
 const termReceipts=await call("/api/finance-term-receipts",{workspace:firm.data,entity},a.cookie);assert.equal(termReceipts.status,200);assert.equal(termReceipts.data.length,2);assert.ok(termReceipts.data.every(r=>!("request" in r)));
 assert.equal((await call("/api/finance-save",{...draft,approved:true},a.cookie)).status,400);
 assert.equal((await call("/api/finance-history",{workspace:w,entity,object:saved.data.object,before:null},a.cookie)).status,403);
 assert.equal((await call("/api/finance-save",draft,b.cookie)).status,403);
 const intakeAgreement=await call("/api/create-client-matter",{workspace:firm.data,title:"Synthetic agreement matter",clientName:"Synthetic client",request:randomUUID()},a.cookie);assert.equal(intakeAgreement.status,200);
 const tplAgreement=await call("/api/finance-save",{...draft,operation:randomUUID(),kind:"fee-template",title:"Synthetic hourly template",terms:{currency:"ILS",items:[{id:"hour",kind:"hourly",unit:6,rounding:"up"}]}},a.cookie);assert.equal(tplAgreement.status,200);
 const proposal={workspace:firm.data,entity,matter:intakeAgreement.data,agreement:null,operation:randomUUID(),expected:0,template:tplAgreement.data.object,templateVersion:1,rate:saved.data.object,rateVersion:1,from:"2027-01-01",until:null};
 const savedAgreement=await call("/api/finance-agreement-save",proposal,a.cookie);assert.equal(savedAgreement.status,200);assert.equal(savedAgreement.data.postable,false);
 assert.equal((await call("/api/finance-agreement-save",proposal,a.cookie)).data.replayed,true);
 assert.equal((await call("/api/finance-agreement-save",{...proposal,operation:randomUUID(),rate:null,rateVersion:null},a.cookie)).status,400);
 assert.equal((await call("/api/finance-agreement-save",{...proposal,signed:true},a.cookie)).status,400);
 assert.equal((await call("/api/finance-agreement-save",proposal,b.cookie)).status,403);
 const partyScope={workspace:firm.data};
 const canonicalCreate={...partyScope,operation:randomUUID(),action:"create",party:null,matter:null,name:"Synthetic reusable party",kind:"organization",role:null,title:null};
 const canonicalParty=await call("/api/party-command",canonicalCreate,a.cookie);assert.equal(canonicalParty.status,200);
 const canonicalId=canonicalParty.data.party;assert.equal((await call("/api/party-command",canonicalCreate,a.cookie)).data.replayed,true);
 assert.equal((await call("/api/party-command",{...canonicalCreate,name:"Different synthetic name"},a.cookie)).status,400);
 const partyLink={...partyScope,operation:randomUUID(),action:"link",party:canonicalId,matter:intakeAgreement.data,name:null,kind:null,role:"payer",title:null};
 assert.equal((await call("/api/party-command",partyLink,a.cookie)).status,200);
 const linkedParties=await call("/api/matter-party-list",{...partyScope,matter:intakeAgreement.data,after:null},a.cookie);assert.equal(linkedParties.status,200);
 assert.ok(linkedParties.data.some(x=>x.id===canonicalId&&x.roles.includes("payer")));assert.ok(linkedParties.data.some(x=>x.roles.includes("client")&&x.id!==canonicalId));
 const canonicalMatter=await call("/api/party-command",{...partyLink,operation:randomUUID(),action:"new-matter",matter:null,role:"client",title:"Second synthetic matter"},a.cookie);assert.equal(canonicalMatter.status,200);
 const relatedMatters=await call("/api/party-matter-list",{...partyScope,party:canonicalId,after:null},a.cookie);assert.equal(relatedMatters.status,200);assert.equal(relatedMatters.data.length,2);
 assert.equal((await call("/api/party-list",{...partyScope,after:null},b.cookie)).status,403);
 assert.equal((await call("/api/party-matter-list",{workspace:w,party:canonicalId,after:null},a.cookie)).status,403);
 assert.equal((await call("/api/party-command",{...partyLink,role:"tax-approved"},a.cookie)).status,400);
 assert.equal((await call("/api/party-capabilities",partyScope,a.cookie)).data.can_create,true);
 const partyReceipts=await call("/api/party-receipts",partyScope,a.cookie);assert.equal(partyReceipts.status,200);assert.equal(partyReceipts.data.length,3);assert.ok(partyReceipts.data.every(r=>!("request" in r)));assert.equal((await call("/api/party-receipts",partyScope,b.cookie)).status,403);
 const agreementScope={workspace:firm.data,entity,matter:intakeAgreement.data};
 const legacyBinding=await call("/api/finance-agreement-parties",{...agreementScope,agreement:savedAgreement.data.agreement,version:1},a.cookie);assert.equal(legacyBinding.status,200);assert.equal(legacyBinding.data.binding,"unbound-legacy-draft");
 const canonicalClient=linkedParties.data.find(x=>x.roles.includes("client")).id;
 const boundProposal={...proposal,agreement:savedAgreement.data.agreement,operation:randomUUID(),expected:1,parties:[{party:canonicalClient,role:"client"},{party:canonicalId,role:"payer"}]};
 const boundSave=await call("/api/finance-agreement-save-bound",boundProposal,a.cookie);assert.equal(boundSave.status,200);assert.equal(boundSave.data.partyBinding,"explicit-draft");assert.equal(boundSave.data.version,2);
 assert.equal((await call("/api/finance-agreement-save-bound",{...boundProposal,parties:[...boundProposal.parties].reverse()},a.cookie)).data.replayed,true);
 const selectedRoles=await call("/api/finance-agreement-parties",{...agreementScope,agreement:savedAgreement.data.agreement,version:2},a.cookie);assert.equal(selectedRoles.status,200);assert.equal(selectedRoles.data.parties.length,2);assert.ok(selectedRoles.data.parties.some(x=>x.party===canonicalId&&x.role==="payer"));
 assert.equal((await call("/api/finance-agreement-parties",{...agreementScope,agreement:savedAgreement.data.agreement,version:2},b.cookie)).status,403);
 assert.equal((await call("/api/finance-agreement-save-bound",{...boundProposal,operation:randomUUID(),expected:2,parties:[{party:canonicalClient,role:"client"},{party:canonicalClient,role:"payer"}]},a.cookie)).status,403);

 const stationeryScope={workspace:firm.data};
 const stationeryStyle={font:"sans",size:11,color:"#202020",lineHeight:1.3,align:"start",direction:"rtl",bold:false,underline:false,strike:false,slant:"normal",gap:2};
 const stationeryLayout={title:"Synthetic stationery",margins:{top:18,right:18,bottom:18,left:18},header:{style:stationeryStyle,rows:[{field:"office-name",text:"Synthetic office",style:null}]},footer:{style:stationeryStyle,rows:[]}};
 const logoData="iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGPkSon6z8DAwAAACjUByYsPAFAAAAAASUVORK5CYII=";
 const logoStage={...stationeryScope,operation:randomUUID(),label:"Synthetic logo",data:logoData};
 const stagedLogo=await call("/api/brand-stage",logoStage,a.cookie);assert.equal(stagedLogo.status,200);assert.equal(stagedLogo.data.state,"pending");
 assert.equal((await call("/api/brand-stage",logoStage,a.cookie)).data.replayed,true);
 assert.equal((await call("/api/brand-stage",logoStage,b.cookie)).status,403);
 const logoScope={...stationeryScope,asset:stagedLogo.data.id,digest:"f1f9bca8094c7b0513d34574bd765501b5ff7a116e08c2c4159bf2b3738e3134"};
 assert.equal((await call("/api/brand-read",logoScope,a.cookie)).status,403);
 assert.equal((await call("/api/brand-publish",logoScope,a.cookie)).status,403);
 assert.equal((await call("/api/brand-catalog",stationeryScope,b.cookie)).status,403);
 const logoCatalog=await call("/api/brand-catalog",stationeryScope,a.cookie);assert.equal(logoCatalog.status,200);assert.ok(logoCatalog.data.every(x=>!("raw" in x)&&!("png" in x)));
 const contactId=randomUUID(),profileRequest={...stationeryScope,language:"he",expected:0,operation:randomUUID(),contacts:[{id:contactId,field:"office-name",text:"Synthetic office"}]};
 const profileSaved=await call("/api/office-profile-save",profileRequest,a.cookie);assert.equal(profileSaved.status,200);assert.equal(profileSaved.data.revision,1);
 assert.equal((await call("/api/office-profile-save",profileRequest,a.cookie)).data.replayed,true);
 assert.equal((await call("/api/office-profile-read",{...stationeryScope,language:"en",revision:null},a.cookie)).data.status,"missing");
 assert.equal((await call("/api/office-profile-read",{...stationeryScope,language:"he",revision:null},b.cookie)).status,403);
 assert.equal((await call("/api/office-profile-save",profileRequest,b.cookie)).status,403);
 assert.equal((await call("/api/office-profile-save",{...profileRequest,expected:1,operation:randomUUID(),contacts:[...profileRequest.contacts,...profileRequest.contacts]},a.cookie)).status,400);
 const namedTemplate=randomUUID(),namedRequest={...stationeryScope,template:namedTemplate,language:"he",family:"contract",expected:0,operation:randomUUID(),layout:stationeryLayout};
 const namedSaved=await call("/api/letterhead-named-save",namedRequest,a.cookie);assert.equal(namedSaved.status,200);assert.equal(namedSaved.data.revision,1);
 assert.equal((await call("/api/letterhead-named-save",namedRequest,a.cookie)).data.replayed,true);
 assert.equal((await call("/api/letterhead-named-save",namedRequest,b.cookie)).status,403);
 const familyDefault={...stationeryScope,template:namedTemplate,language:"he",family:"contract",expected:0,operation:randomUUID()};
 assert.equal((await call("/api/letterhead-family-default",familyDefault,a.cookie)).status,200);
 const namedSelection={...stationeryScope,language:"he",family:"contract",choice:"auto",template:null,revision:null};
 assert.equal((await call("/api/letterhead-select",namedSelection,a.cookie)).data.template,namedTemplate);
 assert.equal((await call("/api/letterhead-select",{...namedSelection,language:"ar"},a.cookie)).data.status,"missing");
 assert.equal((await call("/api/letterhead-select",namedSelection,b.cookie)).status,403);
 assert.equal((await call("/api/letterhead-select",{...namedSelection,choice:"none",revision:1},a.cookie)).status,400);
 const archiveRequest={...stationeryScope,template:namedTemplate,expected:0,operation:randomUUID(),archived:true};
 assert.equal((await call("/api/letterhead-lifecycle",archiveRequest,a.cookie)).status,400);
 assert.equal((await call("/api/letterhead-lifecycle",archiveRequest,b.cookie)).status,403);
 const clearFamilyDefault={...familyDefault,template:null,expected:1,operation:randomUUID()};
 assert.equal((await call("/api/letterhead-family-default",clearFamilyDefault,a.cookie)).status,200);
 assert.equal((await call("/api/letterhead-lifecycle",archiveRequest,a.cookie)).data.archived,true);
 assert.equal((await call("/api/letterhead-lifecycle",archiveRequest,a.cookie)).data.replayed,true);
 assert.equal((await call("/api/letterhead-select",{...namedSelection,choice:"named",template:namedTemplate,revision:1},a.cookie)).data.status,"missing");
 assert.equal((await call("/api/letterhead-named-read",{...stationeryScope,template:namedTemplate,revision:1},a.cookie)).data.status,"saved");
 assert.equal((await call("/api/letterhead-lifecycle",{...archiveRequest,expected:1,operation:randomUUID(),archived:false},a.cookie)).data.archived,false);
 const branchId=randomUUID(),branchRequest={...stationeryScope,branch:branchId,expected:0,operation:randomUUID(),labels:{he:"Synthetic HE",en:"Synthetic EN",ar:"Synthetic AR"}};
 assert.equal((await call("/api/office-branch-save",branchRequest,a.cookie)).data.revision,1);
 assert.equal((await call("/api/office-branch-save",branchRequest,a.cookie)).data.replayed,true);
 assert.equal((await call("/api/office-branch-save",branchRequest,b.cookie)).status,403);
 assert.equal((await call("/api/office-branches",stationeryScope,a.cookie)).data[0].id,branchId);
 const scopedDefault={...familyDefault,kind:"branch",scope:branchId,expected:0,operation:randomUUID()};
 assert.equal((await call("/api/letterhead-scope-default",scopedDefault,a.cookie)).status,200);
 const scopedSelection={...namedSelection,kind:"branch",scope:branchId};
 assert.equal((await call("/api/letterhead-scoped-select",scopedSelection,a.cookie)).data.template,namedTemplate);
 const branchContactId=randomUUID(),branchProfile={...stationeryScope,branch:branchId,language:"he",expected:0,operation:randomUUID(),contacts:[{id:branchContactId,field:"address",text:"Synthetic branch address"}]};
 assert.equal((await call("/api/branch-profile-save",branchProfile,a.cookie)).data.revision,1);
 assert.equal((await call("/api/branch-profile-save",branchProfile,a.cookie)).data.replayed,true);
 assert.equal((await call("/api/branch-profile-save",branchProfile,b.cookie)).status,403);
 assert.equal((await call("/api/branch-profile-read",{...stationeryScope,branch:branchId,language:"he",revision:1},a.cookie)).data.contacts[0].text,"Synthetic branch address");
 assert.equal((await call("/api/branch-profile-read",{...stationeryScope,branch:branchId,language:"he",revision:null},b.cookie)).status,403);
 const contextSelection={...namedSelection,branch:branchId,entity:null};
 assert.equal((await call("/api/letterhead-context-select",contextSelection,a.cookie)).data.template,namedTemplate);
 assert.equal((await call("/api/letterhead-context-select",{...contextSelection,entity:randomUUID(),choice:"none"},a.cookie)).status,403);
 assert.equal((await call("/api/letterhead-context-select",contextSelection,b.cookie)).status,403);

 assert.equal((await call("/api/letterhead-scoped-select",scopedSelection,b.cookie)).status,403);
 assert.equal((await call("/api/letterhead-scoped-select",{...scopedSelection,kind:"entity",scope:randomUUID()},a.cookie)).status,403);
 assert.equal((await call("/api/letterhead-scope-default",{...scopedDefault,template:null,expected:1,operation:randomUUID()},a.cookie)).status,200);


 const stationeryCatalog=await call("/api/letterhead-catalog",stationeryScope,a.cookie);assert.equal(stationeryCatalog.status,200);assert.equal(stationeryCatalog.data.canManage,true);
 const stationerySave={...stationeryScope,language:"he",expected:0,operation:randomUUID(),layout:stationeryLayout};
 const stationerySaved=await call("/api/letterhead-save",stationerySave,a.cookie);assert.equal(stationerySaved.status,200);assert.equal(stationerySaved.data.revision,1);
 assert.equal((await call("/api/letterhead-save",stationerySave,a.cookie)).data.replayed,true);
 assert.equal((await call("/api/letterhead-resolve",{...stationeryScope,language:null,revision:null},a.cookie)).data.layout.header.rows[0].text,"Synthetic office");
 assert.equal((await call("/api/letterhead-save",{...stationerySave,operation:randomUUID(),layout:{...stationeryLayout,header:{...stationeryLayout.header,style:{...stationeryStyle,color:"url(https://example.invalid)"}}}},a.cookie)).status,400);
 assert.equal((await call("/api/letterhead-catalog",stationeryScope,b.cookie)).status,403);
 assert.equal((await call("/api/letterhead-save",stationerySave,b.cookie)).status,403);
 assert.equal((await call("/api/letterhead-resolve",{...stationeryScope,language:"ar",revision:null},a.cookie)).data.status,"missing");
 const reviewScope={...agreementScope,agreement:savedAgreement.data.agreement,version:2};
 const reviewInitial=await call("/api/finance-review-status",reviewScope,a.cookie);assert.equal(reviewInitial.status,200);assert.equal(reviewInitial.data.canSubmit,true);assert.equal(reviewInitial.data.postable,false);
 const missingSnapshot=await call("/api/finance-snapshot-read",reviewScope,a.cookie);assert.equal(missingSnapshot.status,200);assert.equal(missingSnapshot.data.canCreate,false);
 assert.equal((await call("/api/finance-snapshot-create",reviewScope,a.cookie)).status,403);
 assert.equal((await call("/api/finance-snapshot-read",reviewScope,b.cookie)).status,403);
 assert.equal((await call("/api/finance-snapshot-create",{...reviewScope,payload:{}},a.cookie)).status,400);
 const contractMissing=await call("/api/finance-contract-read",{...reviewScope,revision:null},a.cookie);assert.equal(contractMissing.status,200);assert.equal(contractMissing.data.canEdit,false);
 assert.equal((await call("/api/finance-contract-read",{...reviewScope,revision:null},b.cookie)).status,403);
 assert.equal((await call("/api/finance-contract-save",{...reviewScope,expected:0,operation:randomUUID(),clauses:{},deliverable:true},a.cookie)).status,400);
 const reviewSubmit={...reviewScope,operation:randomUUID(),action:"submit"};
 const reviewSent=await call("/api/finance-review-command",reviewSubmit,a.cookie);assert.equal(reviewSent.status,200);assert.equal(reviewSent.data.state,"in-review");assert.equal(reviewSent.data.postable,false);
 assert.equal((await call("/api/finance-review-command",reviewSubmit,a.cookie)).data.replayed,true);
 assert.equal((await call("/api/finance-review-command",{...reviewSubmit,operation:randomUUID(),action:"approve"},a.cookie)).status,403);
 assert.equal(reviewInitial.data.canSelfReview,false);
 assert.equal((await call("/api/finance-review-command",{...reviewSubmit,operation:randomUUID(),action:"self-review"},a.cookie)).status,403);
 assert.equal((await call("/api/finance-review-command",{...reviewSubmit,operation:randomUUID(),action:"self-review",reason:"not a correction"},a.cookie)).status,400);
 assert.equal((await call("/api/finance-review-status",reviewScope,b.cookie)).status,403);
 assert.equal((await call("/api/finance-review-command",{...reviewSubmit,operation:randomUUID(),action:"activate"},a.cookie)).status,400);
 assert.equal((await call("/api/finance-review-command",{...reviewSubmit,operation:randomUUID(),action:"return"},a.cookie)).status,400);
 assert.equal((await call("/api/finance-review-command",{...reviewSubmit,reason:"Unexpected reason"},a.cookie)).status,400);
 const ownReviewQueue=await call("/api/finance-review-queue",{workspace:firm.data,entity,after:null},a.cookie);assert.equal(ownReviewQueue.status,200);assert.deepEqual(ownReviewQueue.data,[]);
 assert.equal((await call("/api/finance-review-queue",{workspace:firm.data,entity,after:null},b.cookie)).status,403);
 const agreementList=await call("/api/finance-agreement-list",{...agreementScope,after:null},a.cookie);assert.equal(agreementList.status,200);assert.equal(agreementList.data[0].rate_version,1);
 const agreementHistory=await call("/api/finance-agreement-history",{...agreementScope,agreement:savedAgreement.data.agreement,before:null},a.cookie);assert.equal(agreementHistory.status,200);assert.equal(agreementHistory.data[0].template_version,1);
 const agreementReceipts=await call("/api/finance-agreement-receipts",agreementScope,a.cookie);assert.equal(agreementReceipts.status,200);assert.equal(agreementReceipts.data.length,2);assert.ok(agreementReceipts.data.some(x=>x.operation_id===proposal.operation));assert.equal("request" in agreementReceipts.data[0],false);
 assert.equal((await call("/api/finance-agreement-receipts",agreementScope,b.cookie)).status,403);

 execFileSync("psql",["postgresql://postgres:postgres@127.0.0.1:54322/postgres","-v","ON_ERROR_STOP=1","-c","update palma_private.finance_terms_grants set active=false where entity_id='"+entity+"';"],{stdio:"ignore"});
 assert.equal((await call("/api/finance-save",draft,a.cookie)).status,403);
 assert.equal((await call("/api/finance-agreement-receipts",agreementScope,a.cookie)).status,403);
 assert.equal((await call("/api/finance-term-receipts",{workspace:firm.data,entity},a.cookie)).status,403);
 assert.equal((await call("/api/finance-review-command",reviewSubmit,a.cookie)).status,403);
 assert.equal((await call("/api/finance-entities",{workspace:firm.data,after:null},a.cookie)).data.length,0);
 const matter=await call("/api/create-matter",{workspace:w,title:"חוזה סינתטי"},a.cookie);assert.equal(matter.status,200);
 const people=await call("/api/matter-people-page",{workspace:w,matter:matter.data},a.cookie);
 assert.equal(people.status,200);assert.equal(people.data.items.length,1);assert.equal(people.data.items[0].user_id,a.data.actor);
 assert.equal((await call("/api/matter-people-page",{workspace:w,matter:matter.data},b.cookie)).status,403);
 assert.equal((await call("/api/matter-people-page",{workspace:firm.data,matter:matter.data},a.cookie)).status,403);
 const task=await call("/api/create-task",{workspace:w,matter:matter.data,title:"סקירת חוזה"},a.cookie);assert.equal(task.status,200);
 const view=await call("/api/workspace",{workspace:w},a.cookie);assert.equal(view.status,200);assert.equal(view.data.matters.length,1);assert.equal(view.data.resources.length,1);
 assert.equal((await call("/api/workspace",{workspace:w},b.cookie)).status,403);
 const summaryArgs={workspace:w,matter:matter.data,confirmed:true};
 assert.equal((await call("/api/matter-summary",{...summaryArgs,confirmed:false},a.cookie)).status,400);
 assert.equal((await call("/api/matter-summary",summaryArgs,b.cookie)).status,403);
 const summary=await call("/api/matter-summary",summaryArgs,a.cookie);
 assert.equal(summary.status,200);assert.equal(summary.data.matter.id,matter.data);assert.equal(summary.data.resources.length,1);assert.ok(summary.data.receipt);
 assert.equal(createHash("sha256").update(summary.data.export_text,"utf8").digest("hex"),summary.data.sha256);
 assert.equal(JSON.parse(summary.data.export_text).receipt,summary.data.receipt);
 assert.equal((await call("/api/case-activity",{workspace:w,matter:matter.data},b.cookie)).status,403);
 const audit=await call("/api/professional-events",{workspace:w,matter:matter.data},a.cookie);
 assert.equal(audit.status,200);assert.ok(audit.data.some(x=>x.id===summary.data.receipt&&x.kind==="matter.summary.generated"));
 assert.equal((await call("/api/professional-events",{workspace:w,matter:matter.data},b.cookie)).status,403);
 // Audit Explorer HTTP boundary and default office capture policy.
 const explorerArgs={workspace:w,matter:matter.data,category:"export"};
 const xp=await call("/api/audit-explorer",explorerArgs,a.cookie);
 assert.equal(xp.status,200);assert.equal(xp.data.items.length,1);assert.equal(xp.data.items[0].content_sha256,summary.data.sha256);
 assert.equal(xp.data.next,null);
 assert.equal((await call("/api/audit-explorer",explorerArgs,b.cookie)).status,403);
 assert.equal((await call("/api/audit-explorer",{...explorerArgs,category:"invalid"},a.cookie)).status,400);
 assert.equal((await call("/api/audit-explorer",{...explorerArgs,before:{at:"invalid",id:"core:1"}},a.cookie)).status,400);
 const policy=await call("/api/capture-policy",{workspace:w},a.cookie);
 assert.equal(policy.status,200);assert.equal(policy.data.allow_exception,false);assert.equal(policy.data.os_state,"unknown");
 assert.equal((await call("/api/capture-policy",{workspace:w},b.cookie)).status,403);
 assert.equal((await call("/api/request-capture-exception",{workspace:w,acknowledged:false},a.cookie)).status,400);
 assert.equal((await call("/api/request-capture-exception",{workspace:w,acknowledged:true},a.cookie)).status,403);
 assert.equal((await call("/api/confirm-capture-exception",{workspace:w,exception:randomUUID(),confirmed:false},a.cookie)).status,400);
 assert.equal((await call("/api/revoke-capture-exception",{workspace:w},a.cookie)).data,0);
 // Authenticated native metadata intake; no real OS event or network-enabled native app.
 const report={workspace:w,matter:null,request:randomUUID(),source:"android_callback_report",reportedAt:new Date(Date.now()-60000).toISOString()};
 const nativeReceipt=await call("/api/native-capture-report",report,a.cookie);
 assert.equal(nativeReceipt.status,200);assert.equal(nativeReceipt.data.assurance,"client_report_only");assert.equal(nativeReceipt.data.matter,null);
 assert.deepEqual((await call("/api/native-capture-report",report,a.cookie)).data,nativeReceipt.data);
 assert.equal((await call("/api/native-capture-report",{...report,matter:matter.data},a.cookie)).status,400);
 assert.equal((await call("/api/native-capture-report",{...report,source:"server"},a.cookie)).status,400);
 assert.equal((await call("/api/native-capture-report",report,b.cookie)).status,403);
 assert.equal((await call("/api/unassigned-capture-reports",{workspace:w},a.cookie)).data.length,1);
 assert.equal((await call("/api/unassigned-capture-reports",{workspace:w},b.cookie)).status,403);
 const [core,versions]=await Promise.all([call("/api/workspace-core",{workspace:w},a.cookie),call("/api/workspace-versions",{workspace:w},a.cookie)]);
 assert.equal(core.status,200);assert.equal(versions.status,200);
 assert.equal(core.data.workspace.id,w);assert.deepEqual(core.data.matters,view.data.matters);assert.deepEqual(core.data.resources,view.data.resources);
 assert.equal("versions" in core.data,false);assert.equal(versions.data.workspace,w);assert.deepEqual(versions.data.versions,view.data.versions);
 for(const path of ["/api/workspace-core","/api/workspace-versions"]){
  assert.equal((await call(path,{workspace:w},b.cookie)).status,403);
  assert.equal((await call(path,{workspace:w})).status,401);
  assert.equal((await call(path,{workspace:"not-a-uuid"},a.cookie)).status,400);
 }
 assert.equal((await call("/api/complete-task",{workspace:w,task:task.data},b.cookie)).status,403);
 assert.equal((await call("/api/search",{workspace:w,query:"חוזה"},b.cookie)).data.length,0);
 assert.equal((await call("/api/search",{workspace:w,query:"חוזה"},a.cookie)).data.length,2);
 assert.equal((await call("/api/complete-task",{workspace:w,task:task.data},a.cookie)).data,true);
 assert.equal((await call("/api/complete-task",{workspace:w,task:task.data},a.cookie)).data,false);
 assert.equal((await call("/api/compare",{workspace:w,old:task.data,new:matter.data},a.cookie)).status,403);
 
 // Server-side task rewind: isolated fixture, no automatic mutation replay.
 const rt=await call("/api/create-task",{workspace:w,matter:matter.data,title:"Reversible task"},a.cookie);
 assert.equal(rt.status,200);
 const complete={workspace:w,task:rt.data,operation:randomUUID(),command:"complete",revision:0};
 assert.equal((await call("/api/task-action",complete,b.cookie)).status,403);
 const committed=await call("/api/task-action",complete,a.cookie);
 assert.equal(committed.status,200);assert.equal(committed.data.state,"committed");assert.equal(committed.data.revision,1);
 assert.equal((await call("/api/task-action",complete,a.cookie)).data.replayed,true);
 const undo={workspace:w,task:rt.data,operation:randomUUID(),command:"undo",revision:1,parent:complete.operation};
 assert.equal((await call("/api/task-action",undo,a.cookie)).data.status,"open");
 const redo={workspace:w,task:rt.data,operation:randomUUID(),command:"redo",revision:2,parent:undo.operation};
 assert.equal((await call("/api/task-action",redo,a.cookie)).data.status,"completed");
 assert.equal((await call("/api/task-action",{...undo,operation:randomUUID()},a.cookie)).data.state,"conflict");
 const history=await call("/api/task-history",{workspace:w},a.cookie);
 assert.equal(history.status,200);assert.equal(history.data.length,3);
 assert.equal((await call("/api/task-history",{workspace:w},b.cookie)).status,403);
 assert.equal((await call("/api/task-action",{...complete,revision:-1},a.cookie)).status,400);
 const activity=await call("/api/case-activity",{workspace:w,matter:matter.data},a.cookie);assert.equal(activity.status,200);for(const kind of ["task.completed","task.completion_undone","task.completion_redone","matter.summary.generated"])assert.ok(activity.data.some(x=>x.kind===kind),kind);
 // Real Storage HTTP round trip, deliberately WITHOUT scan attestation.
 const doc=await call("/api/create-document",{workspace:w,matter:matter.data,title:"Synthetic file"},a.cookie);
 assert.equal(doc.status,200);
 const file=Buffer.from("%PDF-1.4\n% synthetic quarantine fixture\n");
 const spec={workspace:w,document:doc.data,mime:"application/pdf",bytes:file.length};
 assert.equal((await call("/api/reserve-version",spec,b.cookie)).status,403);
 const reservation=await call("/api/reserve-version",spec,a.cookie);
 assert.equal(reservation.status,200);
 const v=reservation.data.version;
 const args={workspace:w,version:v};
 const raw=async(cookie,bytes,mime="application/pdf",o=origin)=>{
  const r=await fetch(origin+"/api/upload-version",{method:"POST",headers:{Cookie:cookie,Origin:o,"Content-Type":mime,"x-palma-workspace":w,"x-palma-version":v},body:bytes});
  return {status:r.status,data:await r.json()};
 };
 assert.equal((await raw(b.cookie,file)).status,403);
 assert.equal((await raw(a.cookie,file,"application/pdf","http://evil.invalid")).status,403);
 assert.equal((await raw(a.cookie,file,"image/png")).status,400);
 assert.equal((await raw(a.cookie,Buffer.from("short"))).status,400);
 assert.equal((await call("/api/finalize-version",args,a.cookie)).status,400);
 const uploaded=await raw(a.cookie,file);
 assert.equal(uploaded.status,200);
 assert.equal(uploaded.data.state,"uploaded_unfinalized");
 // A reserved object cannot be overwritten, even by the uploader.
 assert.notEqual((await raw(a.cookie,file)).status,200);
 assert.equal((await call("/api/finalize-version",args,b.cookie)).status,403);
 assert.equal((await call("/api/finalize-version",args,a.cookie)).data.state,"quarantined");
 assert.equal((await call("/api/finalize-version",args,a.cookie)).data.state,"quarantined");
 assert.equal((await call("/api/version-status",args,a.cookie)).data.state,"quarantined");
 assert.equal((await call("/api/version-status",args,b.cookie)).status,403);
 assert.equal((await raw(a.cookie,file)).status,403);
 assert.equal((await call("/api/workspace",{workspace:w},a.cookie)).data.versions.length,0);
 // Service role used only by the fixture to prove the exact bytes exist.
 const storage=await fetch("http://127.0.0.1:54321/storage/v1/object/authenticated/palma-documents/"+w+"/"+doc.data+"/"+v,{headers:{apikey:admin,Authorization:"Bearer "+admin}});
 assert.equal(storage.ok,true);
 assert.deepEqual(Buffer.from(await storage.arrayBuffer()),file);
 console.log("Storage HTTP quarantine smoke passed; no clean attestation made.");

 // Connect C1a.1: receipt idempotency and real Storage with existing transport.
 const op={...spec,request:randomUUID()};
 assert.equal((await call("/api/prepare-capture",op,b.cookie)).status,403);
 assert.equal((await call("/api/prepare-capture",op)).status,401);
 const [first,retry]=await Promise.all([call("/api/prepare-capture",op,a.cookie),call("/api/prepare-capture",op,a.cookie)]);
 assert.equal(first.status,200);assert.equal(retry.status,200);
 assert.deepEqual(first.data,retry.data);assert.equal(first.data.state,"awaiting_upload");
 assert.equal((await call("/api/prepare-capture",{...op,bytes:file.length+1},a.cookie)).status,400);
 const lookup={workspace:w,request:op.request};
 assert.equal((await call("/api/get-capture",lookup,b.cookie)).status,403);
 assert.equal((await call("/api/list-captures",{workspace:w},b.cookie)).status,403);
 assert.equal((await call("/api/finish-capture",lookup,a.cookie)).status,400);
 const cv=first.data.version;
 const uploadReceipt=await fetch(origin+"/api/upload-version",{method:"POST",headers:{Cookie:a.cookie,Origin:origin,"Content-Type":op.mime,"x-palma-workspace":w,"x-palma-version":cv},body:file});
 assert.equal(uploadReceipt.status,200);assert.equal((await uploadReceipt.json()).state,"uploaded_unfinalized");
 assert.equal((await call("/api/get-capture",lookup,a.cookie)).data.state,"awaiting_upload");
 const finished=await call("/api/finish-capture",lookup,a.cookie);
 assert.equal(finished.status,200);assert.equal(finished.data.state,"received_processing");
 assert.deepEqual((await call("/api/finish-capture",lookup,a.cookie)).data,finished.data);
 assert.deepEqual((await call("/api/prepare-capture",op,a.cookie)).data,finished.data);
 assert.equal((await call("/api/finish-capture",lookup,b.cookie)).status,403);
 const receipts=await call("/api/list-captures",{workspace:w},a.cookie);
 assert.equal(receipts.status,200);assert.deepEqual(receipts.data,[finished.data]);
 assert.equal((await call("/api/workspace-versions",{workspace:w},a.cookie)).data.versions.length,0);
 console.log("Connect receipt HTTP: concurrent retry, metadata mismatch, actual upload, quarantine and scope checks passed.");

 // Uploader-private, unfiled staging. Real bytes; no scan or ready claim.
 const inboxOp={workspace:w,request:randomUUID(),label:"Synthetic unfiled.pdf",mime:"application/pdf",bytes:file.length};
 const inboxLookup={workspace:w,request:inboxOp.request};
 assert.equal((await call("/api/prepare-inbox",inboxOp,b.cookie)).status,403);
 const [in1,in2]=await Promise.all([call("/api/prepare-inbox",inboxOp,a.cookie),call("/api/prepare-inbox",inboxOp,a.cookie)]);
 assert.equal(in1.status,200);assert.deepEqual(in1.data,in2.data);
 assert.equal(in1.data.state,"awaiting_upload");assert.equal("object_path" in in1.data,false);
 assert.equal((await call("/api/prepare-inbox",{...inboxOp,label:"Changed"},a.cookie)).status,400);
 assert.equal((await call("/api/get-inbox",inboxLookup,b.cookie)).status,403);
 assert.equal((await call("/api/finish-inbox",inboxLookup,a.cookie)).status,400);
 const inboxRaw=async(cookie,content=file,mime=inboxOp.mime)=>fetch(origin+"/api/upload-inbox",{method:"POST",headers:{Cookie:cookie,Origin:origin,"Content-Type":mime,"x-palma-workspace":w,"x-palma-request":inboxOp.request},body:content});
 assert.equal((await inboxRaw(b.cookie)).status,403);
 assert.equal((await inboxRaw(a.cookie,Buffer.from("short"))).status,400);
 const ir=await inboxRaw(a.cookie);assert.equal(ir.status,200);assert.equal((await ir.json()).item,in1.data.item);
 assert.notEqual((await inboxRaw(a.cookie)).status,200);
 const inboxDone=await call("/api/finish-inbox",inboxLookup,a.cookie);
 assert.equal(inboxDone.status,200);assert.equal(inboxDone.data.state,"received_quarantined");
 assert.deepEqual((await call("/api/finish-inbox",inboxLookup,a.cookie)).data,inboxDone.data);
 assert.deepEqual((await call("/api/list-inbox",{workspace:w},a.cookie)).data,[inboxDone.data]);
 assert.equal((await call("/api/list-inbox",{workspace:w},b.cookie)).status,403);
 assert.equal((await call("/api/finish-inbox",inboxLookup,b.cookie)).status,403);
 assert.equal((await inboxRaw(a.cookie)).status,403);
 const inboxStored=await fetch("http://127.0.0.1:54321/storage/v1/object/authenticated/palma-inbox/"+w+"/"+a.data.actor+"/"+in1.data.item,{headers:{apikey:admin,Authorization:"Bearer "+admin}});
 assert.equal(inboxStored.ok,true);assert.deepEqual(Buffer.from(await inboxStored.arrayBuffer()),file);
 assert.equal((await call("/api/workspace-versions",{workspace:w},a.cookie)).data.versions.length,0);
 console.log("Private inbox HTTP quarantine and retry checks passed; no ready or file read capability.");

 // Trusted worker copies actual private bytes, then commits a scan job, not a clean result.
 const filingSpec={...inboxLookup,document:doc.data,confirmed:true};
 assert.equal((await call("/api/prepare-inbox-filing",{...filingSpec,confirmed:false},a.cookie)).status,400);
 assert.equal((await call("/api/prepare-inbox-filing",filingSpec,b.cookie)).status,403);
 const [f1,f2]=await Promise.all([call("/api/prepare-inbox-filing",filingSpec,a.cookie),call("/api/prepare-inbox-filing",filingSpec,a.cookie)]);
 assert.equal(f1.status,200);assert.equal(f2.status,200);assert.deepEqual(f1.data,f2.data);assert.equal(f1.data.state,"queued");
 const fv=f1.data.version;
 assert.equal((await call("/api/get-inbox-filing",inboxLookup,b.cookie)).status,403);
 assert.equal((await call("/api/finalize-version",{workspace:w,version:fv},a.cookie)).status,403);
 const unauthorizedUpload=await fetch(origin+"/api/upload-version",{method:"POST",headers:{Cookie:a.cookie,Origin:origin,"Content-Type":inboxOp.mime,"x-palma-workspace":w,"x-palma-version":fv},body:file});
 assert.notEqual(unauthorizedUpload.status,200);
 const worker=execFileSync("python3",["workers/documents/filing.py"],{encoding:"utf8",timeout:150000,env:{PATH:process.env.PATH,PALMA_LOCAL_SERVICE_ROLE_KEY:admin}});
 assert.match(worker,/Filing quarantined/);
 const filed=await call("/api/get-inbox-filing",inboxLookup,a.cookie);
 assert.equal(filed.status,200);assert.equal(filed.data.state,"received_processing");assert.equal(filed.data.version_state,"quarantined");assert.equal(filed.data.version,fv);
 assert.deepEqual((await call("/api/prepare-inbox-filing",filingSpec,a.cookie)).data,filed.data);
 const copied=await fetch("http://127.0.0.1:54321/storage/v1/object/authenticated/palma-documents/"+w+"/"+doc.data+"/"+fv,{headers:{apikey:admin,Authorization:"Bearer "+admin}});
 assert.equal(copied.ok,true);assert.deepEqual(Buffer.from(await copied.arrayBuffer()),file);
 assert.equal((await call("/api/workspace-versions",{workspace:w},a.cookie)).data.versions.length,0);
 console.log("Inbox filing HTTP: exact copy, one target version, no user overwrite, quarantine and receipt verified.");

 // Synthetic attestation on real stored fixture bytes. Not a real malware scan.
 const exportSpec={workspace:w,version:v};
 const original=async(p,cookie=a.cookie,o=origin)=>fetch(origin+"/api/original-export",{method:"POST",headers:{"Content-Type":"application/json",Cookie:cookie,Origin:o},body:JSON.stringify(p)});
 assert.equal((await call("/api/preview-original-export",exportSpec,a.cookie)).status,403);
 assert.equal((await original({...exportSpec,confirmed:true})).status,403);
 const hashes=Object.fromEntries([["sha-256","sha256"],["sha-512","sha512"],["sha3-512","sha3-512"]].map(([k,a])=>[k,createHash(a).update(file).digest("hex")]));
 const manifest={policy:"palma.integrity.v1",source_bytes:file.length,digests:hashes};
 async function trusted(name,p){const r=await fetch("http://127.0.0.1:54321/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:admin,Authorization:"Bearer "+admin,"Content-Type":"application/json"},body:JSON.stringify(p)});assert.equal(r.ok,true,name);return r.json();}
 async function attest(version,digests){
  assert.equal(await trusted("palma_record_scan_v2",{p_version:version,p_clean:true,p_sha256:digests["sha-256"],p_sha512:digests["sha-512"],p_sha3_512:digests["sha3-512"],p_bytes:file.length,p_mime:"application/pdf"}),true);
  assert.equal(await trusted("palma_publish_extraction",{p_version:version,p_payload:{schema:"palma.extraction.v2",integrity:{...manifest,digests},source_sha256:digests["sha-256"],source_bytes:file.length,mime:"application/pdf",requires_review:true,blocks:[{page:1,method:"synthetic_fixture",text:"30 ימים"}]},p_artifact_sha256:"1".repeat(64)}),true);
 }
 await attest(v,hashes);
 // Signing draft API: synthetic source attestation above, never a real signature.
 const signRecipient=randomUUID(),signField=randomUUID();
 const signScope={workspace:w,matter:matter.data,version:v};
 const signLayout={recipients:[{id:signRecipient,principalId:a.data.actor,stage:1,profile:"electronic_intent"}],fields:[{id:signField,recipientId:signRecipient,page:1,x:10000,y:10000,width:200000,height:100000,type:"signature",required:true}]};
 const signRequest={...signScope,draft:null,operation:randomUUID(),expected:0,layout:signLayout};
 // Preview publication fixture: a synthetic one-pixel PNG, not an actual scan.
 const previewScope={...signScope,page:1};
 assert.equal((await call("/api/sign-preview-read",previewScope,a.cookie)).data.status,"unavailable");
 assert.equal((await call("/api/sign-preview-read",previewScope)).status,401);
 assert.equal((await call("/api/sign-preview-read",previewScope,a.cookie,"http://evil.invalid")).status,403);
 const previewSource=await trusted("palma_sign_preview_source",{p_version:v});assert.deepEqual(previewSource.integrity,manifest);
 const samplePng=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR2UAAAAASUVORK5CYII=","base64");
 const metadata={schema:"palma.pdf.preview.v1",sourceIntegrity:manifest,pageCount:1,pages:[{page:1,rotation:0,mediaBoxApprox:[0,0,100,100],cropBoxApprox:[0,0,100,100],displayRatioUnits:[100,100]}],renderedPage:1,raster:{mime:"image/png",width:1,height:1,bytes:samplePng.length,sha256:createHash("sha256").update(samplePng).digest("hex")},coordinateSpace:"display-crop-top-left-normalized",geometryUnits:"poppler-rounded-hundredths-not-user-space-attestation",signable:false};
 const canonicalPreviewFixture=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonicalPreviewFixture).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonicalPreviewFixture(x[k])).join(",")+"}";
 metadata.previewSha256=createHash("sha256").update(canonicalPreviewFixture(metadata),"utf8").digest("hex");
 const publication={p_version:v,p_page:1,p_metadata:metadata,p_png_base64:samplePng.toString("base64")};
 assert.equal(await trusted("palma_sign_preview_publish",publication),true);
 assert.equal(await trusted("palma_sign_preview_publish",publication),false);
 for(const changed of [{...publication,p_metadata:{...metadata,signable:true}},{...publication,p_metadata:{...metadata,previewSha256:"c".repeat(64)}},{...publication,p_metadata:{...metadata,raster:{...metadata.raster,sha256:"0".repeat(64)}}}]){
  const r=await fetch("http://127.0.0.1:54321/rest/v1/rpc/palma_sign_preview_publish",{method:"POST",headers:{apikey:admin,Authorization:"Bearer "+admin,"Content-Type":"application/json"},body:JSON.stringify(changed)});assert.equal(r.ok,false);
 }
 const rasterRead=await call("/api/sign-preview-read",previewScope,a.cookie);
 assert.equal(rasterRead.status,200);assert.equal(rasterRead.data.status,"ready");assert.equal(rasterRead.data.signable,false);assert.equal(rasterRead.data.png,publication.p_png_base64);assert.deepEqual(rasterRead.data.metadata,metadata);
 assert.equal((await call("/api/sign-preview-read",previewScope,b.cookie)).status,403);
 assert.equal((await call("/api/sign-preview-read",{...previewScope,matter:randomUUID()},a.cookie)).status,403);
 assert.equal((await call("/api/sign-preview-read",{...previewScope,workspace:firm.data},a.cookie)).status,403);
 assert.equal((await call("/api/sign-preview-read",{...previewScope,page:21},a.cookie)).status,400);
 assert.equal((await call("/api/sign-preview-read",{...previewScope,sourceIntegrity:manifest},a.cookie)).status,400);
 const cacheTest=await fetch(origin+"/api/sign-preview-read",{method:"POST",headers:{"Content-Type":"application/json",Origin:origin,Cookie:a.cookie},body:JSON.stringify(previewScope)});
 assert.equal(cacheTest.headers.get("cache-control"),"no-store");await cacheTest.body.cancel();
 // Revocation after cached publication must deny a new read, without deleting the raster.
 const sourceDocument=(await call("/api/workspace-versions",{workspace:w},a.cookie)).data.versions.find(x=>x.id===v).document_id;
 const denyWhere="workspace_id='"+w+"' and resource_id='"+sourceDocument+"' and user_id='"+a.data.actor+"'";
 execFileSync("psql",["postgresql://postgres:postgres@127.0.0.1:54322/postgres","-v","ON_ERROR_STOP=1","-c","insert into palma_private.resource_denials(workspace_id,resource_id,user_id) values ('"+w+"','"+sourceDocument+"','"+a.data.actor+"');"],{stdio:"ignore"});
 try{assert.equal((await call("/api/sign-preview-read",previewScope,a.cookie)).status,403);}
 finally{execFileSync("psql",["postgresql://postgres:postgres@127.0.0.1:54322/postgres","-v","ON_ERROR_STOP=1","-c","delete from palma_private.resource_denials where "+denyWhere],{stdio:"ignore"});}
 assert.equal((await call("/api/sign-preview-read",previewScope,a.cookie)).status,200);

 const signEmpty=await call("/api/sign-draft-list",{...signScope,after:null},a.cookie);
 assert.equal(signEmpty.status,200);assert.deepEqual(signEmpty.data,{items:[],next:null});
 assert.equal((await call("/api/sign-draft-save",signRequest)).status,401);
 assert.equal((await call("/api/sign-draft-save",signRequest,a.cookie,"http://evil.invalid")).status,403);
 assert.equal((await call("/api/sign-draft-save",signRequest,b.cookie)).status,403);
 assert.equal((await call("/api/sign-draft-save",{...signRequest,signable:true},a.cookie)).status,400);
 assert.equal((await call("/api/sign-draft-save",{...signRequest,matter:randomUUID()},a.cookie)).status,403);
 const signSaved=await call("/api/sign-draft-save",signRequest,a.cookie);
 assert.equal(signSaved.status,200);assert.equal(signSaved.data.signable,false);assert.equal(signSaved.data.revision,1);
 const signReplay=await call("/api/sign-draft-save",signRequest,a.cookie);assert.equal(signReplay.data.replayed,true);assert.equal(signReplay.data.draft,signSaved.data.draft);
 const signRead={workspace:w,matter:matter.data,draft:signSaved.data.draft,revision:1};
 const signOriginal=await call("/api/sign-draft-read",signRead,a.cookie);
 assert.equal(signOriginal.status,200);assert.deepEqual(signOriginal.data.payload.layout,signLayout);assert.equal(signOriginal.data.payload.documentSha256,hashes["sha-256"]);
 assert.equal((await call("/api/sign-draft-read",signRead,b.cookie)).status,403);
 const signUpdate={...signRequest,draft:signSaved.data.draft,expected:1,operation:randomUUID(),layout:{...signLayout,fields:[{...signLayout.fields[0],x:20000}]}};
 assert.equal((await call("/api/sign-draft-save",signUpdate,a.cookie)).data.revision,2);
 assert.equal((await call("/api/sign-draft-save",{...signUpdate,operation:randomUUID()},a.cookie)).data.status,"conflict");
 assert.equal((await call("/api/sign-draft-read",signRead,a.cookie)).data.payload.layout.fields[0].x,10000);
 assert.equal((await call("/api/sign-draft-read",{...signRead,revision:null},a.cookie)).data.payload.layout.fields[0].x,20000);
 const signCatalog=await call("/api/sign-draft-list",{...signScope,after:null},a.cookie);
 assert.equal(signCatalog.status,200);assert.equal(signCatalog.data.items.length,1);assert.equal(signCatalog.data.items[0].revision,2);assert.ok(!("payload" in signCatalog.data.items[0]));
 assert.deepEqual((await call("/api/sign-draft-list",{...signScope,after:signSaved.data.draft},a.cookie)).data,{items:[],next:null});
 const signReceipts=await call("/api/sign-draft-receipts",{...signScope,after:null},a.cookie);
 assert.equal(signReceipts.status,200);assert.equal(signReceipts.data.items.length,2);assert.ok(signReceipts.data.items.every(x=>!("request" in x)&&!("payload" in x)&&x.signable===false));
 assert.ok(signReceipts.data.items.some(x=>x.operation_id===signRequest.operation));
 for(const path of ["/api/sign-draft-list","/api/sign-draft-receipts"]){assert.equal((await call(path,{...signScope,after:null},b.cookie)).status,403);assert.equal((await call(path,{...signScope,workspace:firm.data,after:null},a.cookie)).status,403);}
 assert.equal((await call("/api/sign-confirm",{workspace:w},a.cookie)).status,404);
 assert.equal((await call("/api/sign-send",{workspace:w},a.cookie)).status,404);
 console.log("Sign draft HTTP: immutable revisions, scope, replay, receipt recovery, no signing or send.");
 // Archive a reference review generated from exact DB bytes. Synthetic policy and
 // geometry fixtures, never legal approval or verified parser output.
 const archiveScope={workspace:w,matter:matter.data,draft:signSaved.data.draft,revision:2};
 const sourceArgs={p_workspace:w,p_matter:matter.data,p_draft:signSaved.data.draft,p_revision:2};
 assert.equal((await call("/api/sign-review-read",archiveScope,a.cookie)).data.status,"unavailable");
 const reviewInput=await trusted("palma_sign_review_source",sourceArgs);
 const refNow=Date.now();
 const refTrusted={authenticated:true,authorized:true,sessionRevoked:false,sessionExpiresAt:refNow+60000,actorId:a.data.actor,workspaceId:w,matterId:matter.data,documentId:sourceDocument,envelopeId:signSaved.data.draft,envelopeState:"draft",revision:2,draftDigest:reviewInput.draftDigest,versionId:v,documentSha256:hashes["sha-256"],readyVersion:true,pageCount:1,sourceIntegrity:manifest,legalPolicyApproved:true,policyRevision:"synthetic-only",expiresAt:refNow+30000,approvedRecipients:[{...signLayout.recipients[0],minimumPadesProfile:"none"}]};
 const reviewResult=reviewPreparation({storedText:reviewInput.storedText,draftDigest:reviewInput.draftDigest,trusted:refTrusted,now:refNow,geometrySource:{signable:false,sourceIntegrity:manifest,geometryInput:{versionId:v,documentSha256:hashes["sha-256"],pages:[{page:1,mediaBox:["0","0","1","1"],cropBox:["0","0","1","1"],rotation:0,userUnit:"1"}]}}});
 assert.equal(reviewResult.status,"reviewed_reference");
 const publishReview={...sourceArgs,p_review_text:JSON.stringify(reviewResult.review),p_review_sha256:reviewResult.reviewSha256};
 assert.equal((await trusted("palma_sign_review_publish",publishReview)).replayed,false);
 assert.equal((await trusted("palma_sign_review_publish",publishReview)).replayed,true);
 const storedReview=await call("/api/sign-review-read",archiveScope,a.cookie);
 assert.equal(storedReview.status,200);assert.equal(storedReview.data.reviewText,publishReview.p_review_text);assert.equal(storedReview.data.signable,false);assert.equal(storedReview.data.superseded,false);
 assert.equal((await call("/api/sign-review-read",archiveScope,b.cookie)).status,403);
 assert.equal((await call("/api/sign-review-read",archiveScope)).status,401);
 assert.equal((await call("/api/sign-review-read",{...archiveScope,workspace:firm.data},a.cookie)).status,403);
 assert.equal((await call("/api/sign-review-read",{...archiveScope,signable:true},a.cookie)).status,400);
 assert.equal((await call("/api/sign-review-publish",archiveScope,a.cookie)).status,404);
 const rawPublish=async args=>fetch("http://127.0.0.1:54321/rest/v1/rpc/palma_sign_review_publish",{method:"POST",headers:{apikey:admin,Authorization:"Bearer "+admin,"Content-Type":"application/json"},body:JSON.stringify(args)});
 for(const change of [{...reviewResult.review,signable:true},{...reviewResult.review,documentId:randomUUID()},{...reviewResult.review,candidate:{...reviewResult.review.candidate,fields:[]}},{...reviewResult.review,candidate:{...reviewResult.review.candidate,policyRevision:"different"}}]){
  const raw=JSON.stringify(change);const response=await rawPublish({...publishReview,p_review_text:raw,p_review_sha256:createHash("sha256").update(raw).digest("hex")});assert.equal(response.ok,false);
 }
 assert.equal((await rawPublish({...publishReview,p_review_sha256:"0".repeat(64)})).ok,false);
 assert.equal((await call("/api/sign-draft-save",{...signUpdate,operation:randomUUID(),expected:2},a.cookie)).data.revision,3);
 assert.equal((await call("/api/sign-review-read",archiveScope,a.cookie)).data.superseded,true);
 assert.equal((await rawPublish(publishReview)).ok,false);
 execFileSync("psql",["postgresql://postgres:postgres@127.0.0.1:54322/postgres","-v","ON_ERROR_STOP=1","-c","insert into palma_private.resource_denials(workspace_id,resource_id,user_id) values ('"+w+"','"+sourceDocument+"','"+a.data.actor+"');"],{stdio:"ignore"});
 try{assert.equal((await call("/api/sign-review-read",archiveScope,a.cookie)).status,403);}
 finally{execFileSync("psql",["postgresql://postgres:postgres@127.0.0.1:54322/postgres","-v","ON_ERROR_STOP=1","-c","delete from palma_private.resource_denials where "+denyWhere],{stdio:"ignore"});}
 console.log("Sign reference archive HTTP: exact draft binding, immutable receipt, supersession and revocation.");


 const preview=await call("/api/preview-original-export",exportSpec,a.cookie);
 assert.equal(preview.status,200);assert.equal(preview.data.version,v);assert.deepEqual(preview.data.integrity,manifest);
 assert.equal((await call("/api/preview-original-export",exportSpec,b.cookie)).status,403);
 assert.equal((await original({...exportSpec,confirmed:true},b.cookie)).status,403);
 assert.equal((await original({...exportSpec,confirmed:true},"")).status,401);
 assert.equal((await original({...exportSpec,confirmed:false})).status,400);
 assert.equal((await original({...exportSpec,confirmed:true},a.cookie,"http://evil.invalid")).status,403);
 assert.equal((await original({...exportSpec,workspace:firm.data,confirmed:true})).status,403);
 const exported=await original({...exportSpec,confirmed:true});
 assert.equal(exported.status,200);assert.equal(exported.headers.get("content-type"),"application/octet-stream");
 assert.equal(exported.headers.get("cache-control"),"no-store");
 assert.equal(exported.headers.get("x-palma-version"),v);assert.match(exported.headers.get("content-disposition"),/^attachment; filename="palma-.*\.pdf"$/);
 assert.deepEqual(Buffer.from(await exported.arrayBuffer()),file);
 // Attested digests inconsistent with stored bytes must never be released.
 await attest(cv,{...hashes,"sha-256":"0".repeat(64)});
 assert.equal((await original({workspace:w,version:cv,confirmed:true})).status,502);
 console.log("Original export HTTP: exact bytes, explicit confirmation, scope, quarantine, no-store and digest mismatch verified.");
 // Latest filed version; synthetic claim fixture, not actual extraction or legal advice.
 await attest(fv,hashes);
 const rc={workspace:w,version:fv,request:randomUUID(),claims:[{text:"תקופת הודעה 30 ימים",block:1,quote:"30 ימים"}]};
 assert.equal((await call("/api/create-review",rc,b.cookie)).status,403);
 const cr=await call("/api/create-review",rc,a.cookie);assert.equal(cr.status,200);
 assert.equal((await call("/api/create-review",rc,a.cookie)).data,cr.data);
 const rq={workspace:w,revision:cr.data};
 const inbox=await call("/api/review-inbox",{workspace:w},a.cookie);assert.equal(inbox.status,200);assert.ok(inbox.data.items.some(x=>x.id===cr.data&&x.status==="pending"&&!Object.hasOwn(x,"claims")));
 assert.equal((await call("/api/review-inbox",{workspace:w},b.cookie)).status,403);
 assert.equal((await call("/api/review-inbox",{workspace:w,before:{at:"not-a-date",id:randomUUID()}},a.cookie)).status,400);
 assert.equal((await call("/api/get-review",rq,b.cookie)).status,403);
 const rv=await call("/api/get-review",rq,a.cookie);assert.equal(rv.status,200);assert.equal(rv.data.origin,"manual_candidate");
 assert.equal("anchor" in rv.data.claims[0],false);
 const readerArgs={workspace:w,version:fv,mode:"scan",block:1,offset:1};
 const readerIndex=await call("/api/evidence-reader",readerArgs,a.cookie);
 assert.equal(readerIndex.status,200);assert.equal(readerIndex.data.items.length,1);assert.equal("text" in readerIndex.data.items[0],false);
 const readerText=await call("/api/evidence-reader",{...readerArgs,mode:"read",offset:4},a.cookie);
 assert.equal(readerText.status,200);assert.equal(readerText.data.text,"ימים");assert.equal(readerText.data.assurance,"extracted_text_not_original");
 assert.equal((await call("/api/evidence-reader",{...readerArgs,mode:"read"},b.cookie)).status,403);
 assert.equal((await call("/api/evidence-reader",{...readerArgs,mode:"invalid"},a.cookie)).status,400);
 const rd={...rq,claim:1,seq:0,decision:"accept",digest:rv.data.artifact_sha256};
 assert.equal((await call("/api/review-decision",rd,a.cookie)).status,400);
 assert.equal((await call("/api/review-anchor",{...rq,claim:1},b.cookie)).status,403);
 const ra=await call("/api/review-anchor",{...rq,claim:1},a.cookie);assert.equal(ra.status,200);assert.equal(ra.data.anchor.quote,"30 ימים");
 assert.equal((await call("/api/review-decision",rd,a.cookie)).status,200);
 assert.equal((await call("/api/review-decision",rd,a.cookie)).status,400);
 assert.equal((await call("/api/complete-review",{...rq,digest:rd.digest,confirmed:false},a.cookie)).status,400);
 assert.equal((await call("/api/complete-review",{...rq,digest:rd.digest,confirmed:true},a.cookie)).status,200);
 assert.equal((await call("/api/get-review",rq,a.cookie)).data.approval_current,true);
 assert.ok(!(await call("/api/review-inbox",{workspace:w},a.cookie)).data.items.some(x=>x.id===cr.data));
 console.log("Claim review HTTP: source request gate, scope, immutable revision, explicit internal approval.");
 assert.equal((await call("/api/logout",{},a.cookie)).status,200);
 assert.equal((await call("/api/workspaces",{},a.cookie)).status,401);
 assert.equal((await call("/api/workspaces",{},b.cookie)).status,200);
 console.log("Connected HTTP smoke passed: real Auth, scoped data, search, task mutation, denial and local logout.");
}finally{child.kill();}
