import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {ATTENTION_PROFILES,FOCUS_GEOMETRY,attentionPresentation} from "./surface-behavior.mjs";
import {SURFACE_ROUTES,routeAttentionMode} from "./surface-system.mjs";
const root=new URL("../../",import.meta.url);
const read=p=>readFileSync(new URL(p,root),"utf8");
const clean=s=>s.replace(/\/\*[\s\S]*?\*\//g,"");
function cssFiles(dir){return readdirSync(new URL(dir+"/",root),{withFileTypes:true}).flatMap(e=>e.isDirectory()?cssFiles(dir+"/"+e.name):e.name.endsWith(".css")?[dir+"/"+e.name]:[]);}
test("Execute geometry and scrim have one policy owner and one production CSS owner",()=>{
 const css=read("packages/design-system/focus.css");
 assert.ok(read("apps/demo/style.css").includes('@import url("./packages/design-system/focus.css")'));
 for(const token of ["scrim","inset","working-width","expanded-width","mobile-working","mobile-expanded"]){
  assert.ok(css.includes("var(--palma-focus-"+token+")"),token+" consumed");
  assert.ok(read("packages/design-system/surface-behavior.mjs").includes('"--palma-focus-'+token+'"'),token+" published");
 }
 // Reserved selectors and policy tokens in production CSS. Lab03 is an explicit
 // experimental exception; this is a targeted regression gate, not a CSS parser.
 for(const path of [...cssFiles("apps/demo"),...cssFiles("packages/design-system")]){
  if(["packages/design-system/focus.css","apps/demo/focus-lab.css"].includes(path))continue;
  const src=clean(read(path));
  assert.doesNotMatch(src,/\.palma-action-(?:dialog|panel|head|content|dock|tools|outline|grip|review-facts)\b|--palma-focus-(?:scrim|inset|working-width|expanded-width|mobile-working|mobile-expanded)\s*:/,path+" shadows shared Focus");
 }
 const lab=clean(read("apps/demo/focus-lab.css"));
 for(const rule of lab.split("}").filter(x=>x.includes(".palma-action-")))assert.match(rule,/:root(?::is\()?\[data-focus-variant=/,"experimental selector must be variant scoped");
});
test("route intent never silently creates a modal; geometry remains bounded",()=>{
 for(const route of Object.keys(SURFACE_ROUTES)){
  const mode=routeAttentionMode(route);assert.ok(["browse","inspect"].includes(mode),route);
  assert.equal(attentionPresentation(mode).modal,false);assert.equal(routeAttentionMode(route,{protected:true}),"browse");
 }
 assert.ok(FOCUS_GEOMETRY.desktopInset>=0&&FOCUS_GEOMETRY.expandedWidth>FOCUS_GEOMETRY.workingWidth);
 assert.ok(FOCUS_GEOMETRY.mobileWorking>0&&FOCUS_GEOMETRY.mobileExpanded<=1&&FOCUS_GEOMETRY.mobileWorking<FOCUS_GEOMETRY.mobileExpanded);
 assert.ok(ATTENTION_PROFILES.execute.scrim>=0&&ATTENTION_PROFILES.execute.scrim<=1);
});
