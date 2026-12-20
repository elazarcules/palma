import {mkdir,copyFile,rm,writeFile} from "node:fs/promises";
const root=new URL("../",import.meta.url);
const dist=new URL("dist/",root);
await rm(dist,{recursive:true,force:true});
await mkdir(new URL("packages/omnisurface/",dist),{recursive:true});
for(const p of ["index.html","style.css","app.mjs","model.mjs"])await copyFile(new URL("apps/demo/"+p,root),new URL(p,dist));
for(const p of ["context.mjs","engine.mjs","registry.mjs"])await copyFile(new URL("packages/omnisurface/"+p,root),new URL("packages/omnisurface/"+p,dist));
await writeFile(new URL(".nojekyll",dist),"");
console.log("Static synthetic demo assembled; no backend code or credentials.");
