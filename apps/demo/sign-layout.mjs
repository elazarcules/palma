// Synthetic layout only. Units: millionths of physical PDF page dimensions.
export const UNIT=1000000;
export const TYPES=Object.freeze(["signature","initials","text","date","checkbox"]);
export const FIXTURE=Object.freeze([
 Object.freeze({id:"d1000000-0000-0000-0000-000000000001",principalId:"d2000000-0000-0000-0000-000000000001",stage:1,profile:"electronic_intent"}),
 Object.freeze({id:"d1000000-0000-0000-0000-000000000002",principalId:"d2000000-0000-0000-0000-000000000002",stage:2,profile:"electronic_intent"})
]);
const clamp=(n,a,b)=>Math.min(b,Math.max(a,Math.round(n)));
export function moveField(field,x,y){
 if(!Number.isFinite(x)||!Number.isFinite(y))throw new RangeError("Invalid position");
 return {...field,x:clamp(x,0,UNIT-field.width),y:clamp(y,0,UNIT-field.height)};
}
export function createField({id,recipientId,page,type}){
 if(typeof id!=="string"||!FIXTURE.some(r=>r.id===recipientId)||![1,2].includes(page)||!TYPES.includes(type))throw new RangeError("Invalid field");
 const sizes={signature:[340000,90000],initials:[180000,75000],text:[400000,75000],date:[250000,75000],checkbox:[90000,90000]};
 const [width,height]=sizes[type];
 return {id,recipientId,page,x:100000,y:700000,width,height,type,required:true};
}
export function issues(layout){
 const found=[];
 if(!layout.recipients.every(r=>layout.fields.some(f=>f.recipientId===r.id&&f.type==="signature"&&f.required)))found.push("missing");
 const stages=[...new Set(layout.recipients.map(r=>r.stage))].sort((a,b)=>a-b);
 if(stages.some((s,i)=>s!==i+1))found.push("order");
 if(layout.fields.some((a,i)=>layout.fields.slice(i+1).some(b=>a.page===b.page&&a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height)))found.push("overlap");
 return found;
}
