import assert from "node:assert/strict";
// Exercise the actual shared CSS cascade rather than only the token declarations.
export async function assertSemanticPillColors(page) {
 for (const theme of ["light","dark"]) {
  const result=await page.evaluate(async theme=>{
   const root=document.documentElement,previous=root.getAttribute("data-theme");
   root.setAttribute("data-theme",theme);
   const host=document.createElement("div");
   host.hidden=true;document.body.append(host);
   try {
    const {semanticLabel,ROLE_PATHS}=await import("/packages/design-system/semantic.mjs");
    const colors={};
    for(const role of [...Object.keys(ROLE_PATHS),"inflow","outflow"]){
     const pill=semanticLabel(document,role,role,{pill:true});
     pill.dataset.role=role;
     const expected=document.createElement("span");
     expected.style.color="var(--palma-role-"+role+")";
     host.append(pill,expected);
     colors[role]=[getComputedStyle(pill).color,getComputedStyle(expected).color,getComputedStyle(pill.querySelector("svg")).stroke];
    }
    return colors;
   }finally{host.remove();if(previous===null)root.removeAttribute("data-theme");else root.setAttribute("data-theme",previous);}
  },theme);
  for(const [role,[actual,expected,stroke]] of Object.entries(result)){
   assert.equal(actual,expected,theme+" "+role+" pill color");
   assert.equal(stroke,expected,theme+" "+role+" icon color");
  }
  assert.equal(new Set(["appointment","deadline","factual","authority"].map(role=>result[role][0])).size,4,theme+" time roles must remain visually distinct");
 }
}
