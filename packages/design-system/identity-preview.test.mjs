import test from "node:test";
import assert from "node:assert/strict";
import {ENTRY_PROVIDERS,initialEntry,entryTransition} from "./identity-preview.mjs";
test("all synthetic providers require explicit simulation and terms; optional marketing is not required",()=>{
 for(const p of ENTRY_PROVIDERS){let s=initialEntry();assert.equal(entryTransition(s,"finish"),s);s=entryTransition(s,"select",p);assert.equal(s.step,"step");assert.equal(entryTransition(s,"finish"),s);s=entryTransition(s,"simulate","success");assert.equal(s.step,"consent");assert.equal(s.marketing,false);assert.equal(entryTransition(s,"finish"),s);s=entryTransition(s,"terms",true);s=entryTransition(s,"finish");assert.equal(s.step,"complete");assert.equal(s.terms,false);assert.equal(s.marketing,false);}
});
test("failures, uncertainty, cancellation and interruption never grant entry or retain consent",()=>{
 let s=entryTransition(initialEntry(),"select","Email OTP");
 for(const o of ["failure","unknown"]){s=entryTransition(s,"simulate",o);assert.equal(s.step,"step");assert.equal(s.outcome,o);assert.equal(entryTransition(s,"finish"),s);}
 assert.deepEqual(entryTransition(s,"simulate","cancel"),initialEntry());s=entryTransition(s,"simulate","success");s=entryTransition(s,"marketing",true);assert.deepEqual(entryTransition(s,"reset"),initialEntry());assert.equal(entryTransition(s,"back").marketing,false);
});
