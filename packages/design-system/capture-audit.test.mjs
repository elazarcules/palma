import test from "node:test";
import assert from "node:assert/strict";
import {createCaptureAudit} from "./capture-audit.mjs";
function fixture(){let n=0,t=1000;return {a:createCaptureAudit({clock:()=>t,id:()=>String(++n)}),advance:()=>t+=60001};}
test("disable requires two explicit steps",()=>{const {a}=fixture(),t=a.beginDisable();assert.equal(a.disable(t),false);assert.equal(a.enabled(),true);assert.equal(a.acknowledge(t),true);assert.equal(a.disable(t),true);assert.equal(a.enabled(),false);assert.equal(a.disable(t),false);a.enable();assert.equal(a.enabled(),true);});
test("cancel and expiry keep protection on",()=>{const {a,advance}=fixture();let t=a.beginDisable();a.acknowledge(t);a.cancelDisable();assert.equal(a.disable(t),false);t=a.beginDisable();a.acknowledge(t);advance();assert.equal(a.disable(t),false);assert.equal(a.enabled(),true);});
test("events stay scoped and cannot be edited through result",()=>{const {a}=fixture();const r=a.record("personal","m","export.generated");r.kind="edited";a.record("firm","m","capture.simulated_observed");assert.equal(a.list("personal","m")[0].kind,"export.generated");assert.equal(a.list("personal","other").length,0);a.reset("personal");assert.equal(a.list("firm","m").length,1);});
test("reject arbitrary or real screenshot event labels in demo",()=>{const {a}=fixture();assert.throws(()=>a.record("personal","m","capture.observed"));});
