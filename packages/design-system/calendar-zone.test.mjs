import test from "node:test";
import assert from "node:assert/strict";
import {jerusalemDay,jerusalemDayRange,jerusalemClock,jerusalemWallCandidates} from "./calendar-zone.mjs";
test("Jerusalem civil days use distinct real UTC bounds",()=>{
 assert.deepEqual(jerusalemDayRange("2027-02-03"),{start:"2027-02-02T22:00:00.000Z",end:"2027-02-03T22:00:00.000Z",minutes:1440});
 assert.deepEqual(jerusalemDayRange("2027-03-26"),{start:"2027-03-25T22:00:00.000Z",end:"2027-03-26T21:00:00.000Z",minutes:1380});
 assert.deepEqual(jerusalemDayRange("2027-10-31"),{start:"2027-10-30T21:00:00.000Z",end:"2027-10-31T22:00:00.000Z",minutes:1500});
 assert.equal(jerusalemDay("2027-02-02T22:05:00Z"),"2027-02-03");
 for(const bad of ["2027-02-29","2027-02-30","2027-3-1","0000-01-01",null])assert.equal(jerusalemDayRange(bad),null);
});
test("Repeated autumn clock time is disambiguated by offset",()=>{
 assert.equal(jerusalemClock("2027-10-30T22:30:00Z",{offset:true}),"01:30 UTC+03:00");
 assert.equal(jerusalemClock("2027-10-30T23:30:00Z",{offset:true}),"01:30 UTC+02:00");
 assert.equal(jerusalemClock("2027-03-26T00:00:00Z",{offset:true}),"03:00 UTC+03:00");
});

test("Local minute conversion rejects gaps and returns both repeated occurrences",()=>{
 assert.deepEqual(jerusalemWallCandidates("2027-02-03T09:30"),[{instant:"2027-02-03T07:30:00.000Z",offset:"UTC+02:00"}]);
 assert.deepEqual(jerusalemWallCandidates("2027-03-26T02:30"),[]);
 assert.deepEqual(jerusalemWallCandidates("2027-10-31T01:30"),[
  {instant:"2027-10-30T22:30:00.000Z",offset:"UTC+03:00"},
  {instant:"2027-10-30T23:30:00.000Z",offset:"UTC+02:00"}
 ]);
 assert.deepEqual(jerusalemWallCandidates("2027-03-26T03:00"),[{instant:"2027-03-26T00:00:00.000Z",offset:"UTC+03:00"}]);
 for(const bad of ["2027-02-30T10:00","2027-02-03T24:00","2027-02-03T10:60","2027-02-03T10:00Z","2027-02-03T10:00:00","",null])assert.deepEqual(jerusalemWallCandidates(bad),[]);
});
