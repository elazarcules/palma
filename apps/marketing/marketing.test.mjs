import test from "node:test";
import assert from "node:assert/strict";
import {locales,DOMAINS,FEATURE_STATUS} from "./content.mjs";
import {renderPage,sitemap,pagePath} from "./render.mjs";
import {previewAnnouncement} from "../../packages/design-system/announcement.mjs";
import {validateCoverage,ROUTE_COVERAGE,SURFACE_ROUTES} from "../../packages/design-system/coverage.mjs";
import {surfaceProfile,routeAttentionMode} from "../../packages/design-system/surface-system.mjs";
test("approved brand, route coverage and paired translations",()=>{
 assert.equal(DOMAINS.app,"https://hi.palma.co.il");assert.equal(validateCoverage(),true);assert.equal(Object.keys(ROUTE_COVERAGE).length,17);
 assert.deepEqual(locales.he.pages.map(p=>p.slug),locales.en.pages.map(p=>p.slug));
 assert.equal(FEATURE_STATUS.production,"planned");
 for(const [route,contract] of Object.entries(ROUTE_COVERAGE)){assert.equal(SURFACE_ROUTES[route],contract.width);assert.equal(surfaceProfile(route),contract.width);assert.equal(routeAttentionMode(route),contract.attention);assert.equal(surfaceProfile(route,{protected:true}),"protected");assert.equal(routeAttentionMode(route,{protected:true}),"browse");}
 assert.equal(surfaceProfile("matter",{context:true}),"review");
 for(const [lang,l] of Object.entries(locales))for(const page of l.pages){
  const html=renderPage(lang,page);assert.ok(html.includes('class="palma-mark"'));assert.ok(html.includes('class="palma-wordmark"'));assert.equal((html.match(/<h1>/g)||[]).length,1);assert.ok(html.includes("noindex,nofollow"));assert.ok(!html.includes("rel=\"canonical\""));assert.ok(!/[\u2013\u2014]/.test(html));assert.ok(html.includes(page.description));
  const live=renderPage(lang,page,{preview:false});assert.ok(live.includes(DOMAINS.marketing+"/"+pagePath(lang,page.slug)));assert.ok(live.includes('hreflang="he"'));assert.ok(!live.includes("noindex"));assert.ok(sitemap().includes(DOMAINS.marketing+"/"+pagePath(lang,page.slug)));
 }
 assert.throws(()=>previewAnnouncement("https://unapproved.invalid"));assert.ok(previewAnnouncement("./marketing/").includes('href="./marketing/"'));
});

import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
test("original brand vector integrity",()=>{
 const expected={"mark-24.svg":"4dac3352bc412a6e3fec0cf1f884a9c1529bc189","mark-32.svg":"43ea13223f4a9aa36cf17d542f31970af6b6302a","favicon.svg":"a14f3430530db8a7f72238fd833be8bbfe13cebc","wordmark-he.svg":"811a021359d6caaf63606e2445a15157579d9052","wordmark-en.svg":"b5c6faa89c104f45f55bb7ecddddcb3683baa500","RUBIK-OFL-LICENSE.txt":"b25d078b7bea26d8f632da3ad8fc582bc46c2656"};
 for(const [name,sha] of Object.entries(expected)){
  const bytes=readFileSync(new URL("../../packages/design-system/"+name,import.meta.url));
  assert.equal(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex"),sha,name);
 }
});

test("editorial site uses paired substantive routes and no auto-rotating hero",()=>{
 assert.equal(locales.he.pages.length,42);
 for(const [lang,l] of Object.entries(locales)){
  const home=renderPage(lang,l.pages[0]);
  assert.ok(home.includes(l.heroTitle));assert.ok(home.includes(l.specimen.caption));
  assert.equal((home.match(/<details>/g)||[]).length,l.faqs.length);
  assert.ok(!home.includes("data-hero"));assert.ok(!home.includes("Hi, Palma"));
  const routes=new Set(l.pages.map(p=>p.slug));
  for(const item of [...l.capabilities,...l.journeys])assert.ok(routes.has(item[2]),item[2]);
  for(const p of l.pages){
   assert.ok(!renderPage(lang,p).includes("<script"),p.slug);
   assert.ok(!renderPage(lang,p).includes("Hi, Palma"),p.slug);
  }
 }
});

test("thirty bilingual editorial guides have distinct intent, visible content and valid metadata",()=>{
 const expectedClusters=["office","matters","time","trust","digital"];
 for(const [lang,l] of Object.entries(locales)){
  const drafts=l.pages.filter(p=>p.editorialStatus==="draft");
  assert.equal(drafts.length,30);
  assert.equal(new Set(l.pages.map(p=>p.slug)).size,l.pages.length);
  assert.equal(new Set(l.pages.map(p=>p.title)).size,l.pages.length);
  assert.equal(new Set(l.pages.map(p=>p.description)).size,l.pages.length);
  for(const c of expectedClusters)assert.equal(drafts.filter(p=>p.cluster===c).length,6);
  const routes=new Set(l.pages.map(p=>p.slug));
  const library=renderPage(lang,l.pages.find(p=>p.slug==="knowledge"));
  for(const p of drafts){
   assert.equal(p.sections.length,3);assert.equal(p.checklist.length,4);
   assert.ok(routes.has(p.product));
   assert.ok(library.includes(p.slug+"/"),p.slug);
   const html=renderPage(lang,p);
   assert.ok(html.includes('class="article-toc"'));assert.ok(html.includes('id="checklist"'));
   assert.ok(html.includes('class="guide-product"'));assert.ok(html.includes('class="breadcrumb"'));
   assert.ok(html.includes('noindex,nofollow'));
   const live=renderPage(lang,p,{preview:false});
   const json=JSON.parse(live.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
   assert.equal(json["@graph"][0]["@type"],"Article");
   assert.equal(json["@graph"][0].headline,p.title);
   assert.equal(json["@graph"][1]["@type"],"BreadcrumbList");
   assert.ok(live.includes('rel="canonical" href="'+DOMAINS.marketing+"/"+pagePath(lang,p.slug)+'"'));
  }
 }
 assert.equal((sitemap().match(/<loc>/g)||[]).length,84);
});

test("marketing action grammar is explicit across all paired routes",()=>{
 for(const [lang,l] of Object.entries(locales))for(const p of l.pages){const html=renderPage(lang,p);for(const a of html.matchAll(/<a\b[^>]*>/g)){if(a[0].includes('class="skip"'))continue;assert.match(a[0],/data-action-kind="(?:primary|secondary|navigation|card|brand)"/,p.slug+" "+a[0]);}assert.ok(html.includes('data-action-kind="primary"'));}
});

test("home copy describes legal work without redundant section introductions",()=>{
 for(const [lang,l] of Object.entries(locales)){
  const html=renderPage(lang,l.pages[0]);assert.equal(l.heroTitle,l.pages[0].title);
  assert.ok(!html.includes('class="section-lead"'));assert.ok(!html.includes('class="closing-kicker"'));
  assert.ok(html.includes(l.specimen.caption));assert.ok(html.includes(l.demoNote));assert.ok(html.includes(l.faqs[0][1]));
 }
});
