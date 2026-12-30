import {previewAnnouncement} from "../packages/design-system/announcement.mjs";
import {buildMarketing} from "./build-marketing.mjs";
import {mkdir,copyFile,rm,writeFile,readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const root=new URL("../",import.meta.url);
const dist=new URL("dist/",root);
const sources=[
 ...["tokens.css","components.css","mark-24.svg","mark-32.svg","favicon.svg","flow.css","flow.mjs","sense.mjs","rewind.mjs","rhythm.mjs","materials.css","privacy.css","privacy.mjs","capture-audit.mjs","brand.css","wordmark-he.svg","wordmark-en.svg","RUBIK-OFL-LICENSE.txt","appearance.mjs","dock.mjs","elastic-reveal.mjs","time-context.mjs","time-picker.mjs","worktime.mjs","worktime-view.mjs","pull-ladder.mjs","attention.mjs","attention-policy.mjs","finance-preview.mjs","finance-draft.mjs","finance-composer.mjs","identity-preview.mjs","semantic.mjs","surface-system.mjs","surface-behavior.mjs","surface-controller.mjs","focus.css","symbols.mjs","conversation.mjs","announcement.mjs","coverage.mjs","navigation-preferences.mjs","preference-scopes.mjs","finance-workspace.mjs","finance-pricing.mjs","finance-correction-reference.mjs","sign-layout.mjs","schedule-split.mjs","schedule-split-view.mjs","schedule-range.mjs","schedule-adjustment.mjs","schedule-adjustment-view.mjs","schedule-split.css","calendar-zone.mjs"].map(p=>["packages/design-system/"+p,"packages/design-system/"+p]),
 ...["style.css","app.mjs","model.mjs","boot.js","welcome.html","welcome.mjs","welcome.css","sheilta-core.mjs","sheilta-view.mjs","experience-44.mjs","communication-model.mjs","motion-lab.html","motion-lab.css","motion-lab.mjs","motion-lab-02.html","motion-lab-02.css","motion-lab-02.mjs","motion-lab-02-model.mjs","focus-lab.html","focus-lab.css","focus-lab.mjs","sign-lab.html","sign-lab.css","sign-lab.mjs","sign-layout.mjs","interest-lab.html","interest-lab.css","interest-lab.mjs","interest-lab-model.mjs"].map(p=>["apps/demo/"+p,p]),
 ...["context.mjs","engine.mjs","registry.mjs"].map(p=>["packages/omnisurface/"+p,"packages/omnisurface/"+p]),
 ...["exact.mjs","interest.mjs"].map(p=>["packages/calculators/"+p,"packages/calculators/"+p]),
 ...["runtime.mjs","catalogs.mjs"].map(p=>["packages/language/"+p,"packages/language/"+p])
];
const sourceHtml=await readFile(new URL("apps/demo/index.html",root),"utf8");
const html=sourceHtml.replace("<html ", '<html data-environment="preview" ');
const hash=createHash("sha256").update("palma-release-v1\0").update(html);
for(const [src,dest] of sources)hash.update("\0"+dest+"\0").update(await readFile(new URL(src,root)));
const release=hash.digest("hex").slice(0,24),prefix="releases/"+release+"/";
await rm(dist,{recursive:true,force:true});
for(const dir of ["",prefix]){
 for(const sub of ["packages/omnisurface/","packages/design-system/","packages/language/","packages/calculators/"])await mkdir(new URL(dir+sub,dist),{recursive:true});
 for(const [src,dest] of sources)await copyFile(new URL(src,root),new URL(dir+dest,dist));
 // Keep the source wrapper import usable in Node and the release-relative browser build.
 await writeFile(new URL(dir+"sign-layout.mjs",dist),(await readFile(new URL("apps/demo/sign-layout.mjs",root),"utf8")).replaceAll("../../packages/design-system/sign-layout.mjs","./packages/design-system/sign-layout.mjs"));
}
// Root aliases remain for legacy links and existing tests. A new entry point
// always uses a single immutable relative import/CSS/asset namespace.
const entry=html.replace("<!-- PALMA_PREVIEW_ANNOUNCEMENT -->",previewAnnouncement("./marketing/")).replace(/(href|src)="\.\/(style\.css|boot\.js|app\.mjs|packages\/design-system\/favicon\.svg)"/g,(_,attr,path)=>attr+'="./'+prefix+path+'"')
 .replace("<html ", '<html data-release="'+release+'" ');
await writeFile(new URL("index.html",dist),entry);
await writeFile(new URL(prefix+"index.html",dist),html.replace("<!-- PALMA_PREVIEW_ANNOUNCEMENT -->",previewAnnouncement("../../marketing/")).replace("<html ",'<html data-release="'+release+'" '));
await writeFile(new URL("release.json",dist),JSON.stringify({release,entry:prefix+"index.html"})+"\n");
await writeFile(new URL(".nojekyll",dist),"");
console.log("Static synthetic demo assembled; release "+release+"; no backend code or credentials.");

await buildMarketing({output:new URL("marketing/",dist),preview:true});
