// @palma-gap sheilta.model-gateway
// @palma-gap sheilta.legal-research
// Synthetic only. No model calls, storage, network, or trusted ACL claims.
export function examplesFor(data,matter=null){
 const matters=data.matters.filter(m=>matter===null||m.id===matter);
 return matters.flatMap(m=>{
  const ds=data.documents.filter(d=>d.matter===m.id&&d.clauses?.length).sort((a,b)=>b.version-a.version);
  if(!ds.length)return [];
  const latest=ds[0],earlier=ds.find(d=>d.id!==latest.id&&d.clauses.some(c=>latest.clauses.some(x=>x[0]===c[0]&&x[2]!==c[2])));
  const old=earlier?.clauses.find(c=>latest.clauses.some(x=>x[0]===c[0]&&x[2]!==c[2]));
  const current=old?latest.clauses.find(x=>x[0]===old[0]):latest.clauses[0];
  return [{id:latest.id+":"+current[0],matter:m.id,title:m.title,kind:old?"compare":"draft",source:{version:latest.id,label:latest.title,clause:current[0],text:current[2]},suggestion:old?{version:earlier.id,label:earlier.title,clause:old[0],text:old[2]}:null}];
 }).slice(0,3);
}
export function createSheiltaPreview(){
 const map=new Map();let seq=0;
 const key=(scope,matter)=>JSON.stringify([scope,matter??null]);
 function rows(scope,matter){return map.get(key(scope,matter))??[];}
 function find(scope,matter,id){return rows(scope,matter).find(x=>x.id===id);}
 function clone(v){return structuredClone(v);}
 return Object.freeze({
  list(scope,matter){return clone(rows(scope,matter));},
  start(scope,matter,example){
   if(typeof scope!=="string"||!example||matter!==null&&example.matter!==matter||rows(scope,matter).length>=10)return null;
   const s={id:++seq,title:example.title,source:clone(example.source),text:example.source.text,revision:1,proposal:example.suggestion?{...clone(example.suggestion),base:1,status:"pending"}:null,events:[{kind:"created",actor:"import",revision:1}]};
   map.set(key(scope,matter),[s,...rows(scope,matter)]);return clone(s);
  },
  save(scope,matter,id,revision,text){
   const s=find(scope,matter,id);if(!s||s.revision!==revision||typeof text!=="string"||!text.trim()||text.length>4000)return null;
   if(text!==s.text){s.text=text;s.revision++;s.events.push({kind:"manual",actor:"human",revision:s.revision});}return clone(s);
  },
  decide(scope,matter,id,revision,decision){
   const s=find(scope,matter,id),p=s?.proposal;if(!s||!p||s.revision!==revision||p.status!=="pending"||!["accepted","rejected"].includes(decision))return null;
   if(decision==="accepted"&&p.base!==s.revision)return null;
   p.status=decision;if(decision==="accepted"){s.text=p.text;s.revision++;}
   s.events.push({kind:decision,actor:"human",origin:"synthetic_suggestion",revision:s.revision});return clone(s);
  },
  reset(scope){for(const k of map.keys())if(JSON.parse(k)[0]===scope)map.delete(k);}
 });
}
