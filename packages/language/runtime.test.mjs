import test from "node:test";
import assert from "node:assert/strict";
import {languages,resolveLanguage,translate,catalogErrors,legalDate,localDateTime} from "./runtime.mjs";
test("initial catalogs align; Arabic stays planned",()=>{
 assert.deepEqual(catalogErrors(),[]);
 assert.equal(languages.ar.dir,"rtl");
 assert.equal(languages.ar.initialRelease,false);
 assert.equal(resolveLanguage({account:"ar",workspace:"en"}),"en");
 assert.equal(resolveLanguage({account:"en",workspace:"he",device:"he"}),"en");
 assert.equal(resolveLanguage({account:"unknown",workspace:"he",device:"en"}),"he");
 assert.equal(resolveLanguage({device:"en"}),"en");
});
test("translation fallback is visible to diagnostics and carries actual direction",()=>{
 const events=[];
 assert.deepEqual(translate("ar","common.retry",{},e=>events.push(e)),{text:"נסה שוב",lang:"he",dir:"rtl"});
 assert.deepEqual(events,[{language:"ar",key:"common.retry"}]);
 assert.equal(translate("en","common.retry").text,"Try again");
 assert.throws(()=>translate("he","__proto__"),RangeError);
 assert.throws(()=>translate("unknown","common.retry"),RangeError);
});
test("plural and mixed-direction isolation",()=>{
 assert.equal(translate("he","common.results",{count:2}).text,"שתי תוצאות");
 assert.equal(translate("en","common.results",{count:1}).text,"One result");
 assert.equal(translate("en","common.results",{count:3}).text,"\u20683\u2069 results");
 assert.throws(()=>translate("en","common.results",{count:-1}),TypeError);
 assert.throws(()=>translate("en","common.results"),TypeError);
});
test("legal dates are exact civil values, independent of UI language",()=>{
 assert.equal(legalDate("2026-12-23"),"23.12.2026");
 assert.equal(legalDate("2024-02-29"),"29.02.2024");
 for(const bad of ["2026-02-29","2026-04-31","2026-13-01","2026-01-00","2026-1-01","0000-01-01","2026-12-23T00:00:00Z"])assert.throws(()=>legalDate(bad),RangeError);
});
test("general date time explicitly uses locale and timezone",()=>{
 const instant="2026-12-23T22:30:00Z";
 const want=new Intl.DateTimeFormat("he-IL",{dateStyle:"short",timeStyle:"short",timeZone:"Asia/Jerusalem",hourCycle:"h23"}).format(new Date(instant));
 assert.equal(localDateTime("he",instant,{timeZone:"Asia/Jerusalem"}),want);
 assert.throws(()=>localDateTime("he",instant),RangeError);
 assert.throws(()=>localDateTime("en","bad",{timeZone:"UTC"}),RangeError);
});
