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
     expected.style.color=["success","neutral"].includes(role)?"var(--muted)":"var(--palma-role-"+role+")";
     host.append(pill,expected);
     colors[role]=[getComputedStyle(pill).color,getComputedStyle(expected).color,getComputedStyle(pill.querySelector("svg")).stroke,getComputedStyle(pill.querySelector("svg")).display,pill.textContent];
    }
    return colors;
   }finally{host.remove();if(previous===null)root.removeAttribute("data-theme");else root.setAttribute("data-theme",previous);}
  },theme);
  for(const [role,[actual,expected,stroke,display,label]] of Object.entries(result)){
   assert.equal(actual,expected,theme+" "+role+" pill color");
   assert.equal(stroke,expected,theme+" "+role+" icon color");
   assert.equal(label,role,theme+" "+role+" status text retained");
   assert.equal(display==="none",["success","neutral"].includes(role),theme+" "+role+" icon visibility");
  }
  assert.equal(new Set(["appointment","deadline","factual","authority"].map(role=>result[role][0])).size,4,theme+" time roles must remain visually distinct");
 }
}

/** Check actual resolved design tokens; decorative dividers are not control outlines. */
export async function assertPaletteContrast(page) {
 for(const theme of ["light","dark"]){
  const report=await page.evaluate(theme=>{
   const root=document.documentElement,previous=root.getAttribute("data-theme");
   root.setAttribute("data-theme",theme);
   const host=document.createElement("div");host.hidden=true;document.body.append(host);
   const probe=document.createElement("span");host.append(probe);
   const resolve=name=>{probe.style.color="var("+name+")";return getComputedStyle(probe).color;};
   const luminance=color=>{
    const rgb=color.match(/^rgb\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*\)$/);
    if(!rgb)throw new Error("Expected opaque sRGB token: "+color);
    const c=rgb.slice(1).map(Number).map(v=>{const x=v/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});
    return c[0]*.2126+c[1]*.7152+c[2]*.0722;
   };
   const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
   const pairs=[];
   const check=(fg,bg,min)=>pairs.push({fg,bg,min,ratio:ratio(resolve(fg),resolve(bg))});
   try{
    const surfaces=["--canvas","--paper","--soft","--quiet","--elevated"];
    const roles=["inflow","outflow","success","warning","danger","info","review","neutral","appointment","deadline","factual","authority","work","human","assistant","document"];
    for(const bg of surfaces){
     for(const fg of ["--ink","--muted","--accent",...roles.map(r=>"--palma-role-"+r)])check(fg,bg,4.5);
     for(const fg of ["--field","--focus"])check(fg,bg,3);
    }
    for(const bg of ["--accent","--accent-hover","--accent-pressed"])check("--on-accent",bg,4.5);
    check("--palma-preview-ink","--palma-preview-bg",4.5);
    const button=document.createElement("button");button.dataset.actionKind="tertiary";button.className="quiet";host.append(button);
    const style=getComputedStyle(button);
    return {pairs,tertiary:{width:style.borderTopWidth,style:style.borderTopStyle,color:style.borderTopColor,expected:resolve("--field")},hairline:resolve("--hairline"),field:resolve("--field"),canvas:resolve("--canvas"),paper:resolve("--paper"),ink:resolve("--ink")};
   }finally{host.remove();if(previous===null)root.removeAttribute("data-theme");else root.setAttribute("data-theme",previous);}
  },theme);
  assert.deepEqual(report.pairs.filter(x=>x.ratio<x.min),[],theme+" palette contrast");
  assert.equal(report.tertiary.width,"1px");assert.equal(report.tertiary.style,"solid");assert.equal(report.tertiary.color,report.tertiary.expected);
  assert.notEqual(report.hairline,report.field,theme+" separators and controls have different roles");
  assert.notEqual(report.canvas,report.paper,theme+" distinct logical surfaces");
  assert.notEqual(report.ink,report.field);
  if(theme==="dark")assert.equal(report.canvas,"rgb(0, 0, 0)","True Black");
 }
}
