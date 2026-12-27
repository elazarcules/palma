import {mkdir,copyFile,writeFile,rm} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {locales} from "../apps/marketing/content.mjs";
import {renderPage,pagePath,sitemap} from "../apps/marketing/render.mjs";
const root=new URL("../",import.meta.url);
export async function buildMarketing({output=new URL("dist-marketing/",root),preview=true}={}){
 // Editorial release gate: static preview is allowed; production publication requires review.
 if(!preview&&Object.values(locales).some(l=>l.pages.some(p=>p.editorialStatus==="draft")))throw Error("Editorial review required before public build");
 await mkdir(new URL("assets/",output),{recursive:true});
 // Remove retired lockups from incremental builds.
 for(const lang of ["he","en"])await rm(new URL("assets/palma-logo-primary-"+lang+"-color.svg",output),{force:true});
 for(const name of ["tokens.css","components.css","mark-24.svg","mark-32.svg","favicon.svg","brand.css","wordmark-he.svg","wordmark-en.svg","RUBIK-OFL-LICENSE.txt"])await copyFile(new URL("packages/design-system/"+name,root),new URL("assets/"+name,output));
 for(const name of ["marketing.css"])await copyFile(new URL("apps/marketing/"+name,root),new URL("assets/"+name,output));
 for(const [lang,l] of Object.entries(locales))for(const page of l.pages){
  const dir=new URL(pagePath(lang,page.slug),output);await mkdir(dir,{recursive:true});await writeFile(new URL("index.html",dir),renderPage(lang,page,{preview}));
 }
 await writeFile(new URL("robots.txt",output),preview?"User-agent: *\nDisallow: /\n":"User-agent: *\nAllow: /\nSitemap: https://palma.co.il/sitemap.xml\n");
 if(!preview)await writeFile(new URL("sitemap.xml",output),sitemap());else await rm(new URL("sitemap.xml",output),{force:true});
 console.log("Palma marketing built ("+(preview?"non-indexable preview":"public build, deployment requires approval")+")");
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await buildMarketing({preview:!process.argv.includes("--public")});
