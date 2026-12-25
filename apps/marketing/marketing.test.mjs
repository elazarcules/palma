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
  const html=renderPage(lang,page);assert.equal((html.match(/<h1>/g)||[]).length,1);assert.ok(html.includes("noindex,nofollow"));assert.ok(!html.includes("rel=\"canonical\""));assert.ok(!/[\u2013\u2014]/.test(html));assert.ok(html.includes(page.description));
  const live=renderPage(lang,page,{preview:false});assert.ok(live.includes(DOMAINS.marketing+"/"+pagePath(lang,page.slug)));assert.ok(live.includes('hreflang="he"'));assert.ok(!live.includes("noindex"));assert.ok(sitemap().includes(DOMAINS.marketing+"/"+pagePath(lang,page.slug)));
 }
 assert.throws(()=>previewAnnouncement("https://unapproved.invalid"));assert.ok(previewAnnouncement("./marketing/").includes('href="./marketing/"'));
});
