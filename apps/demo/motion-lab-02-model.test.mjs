import test from "node:test";
import assert from "node:assert/strict";
import {JOURNEYS,OUTCOMES,nextStep,stepView,normalizeAmount} from "./motion-lab-02-model.mjs";
test("all journeys and outcomes have deterministic views",()=>{for(const j of Object.keys(JOURNEYS))for(const o of Object.keys(OUTCOMES))for(let s=0;s<4;s++){const v=stepView(j,s,o);assert.ok(v.title&&v.action&&v.description);if(v.resolved)assert.equal(v.description,OUTCOMES[o]);}});
test("identity failure never advances to workspace through blocked outcome",()=>{for(const o of ["failure","unknown","cancel"])assert.equal(stepView("identity",2,o).blocked,true);assert.equal(stepView("identity",2,"success").blocked,false);});
test("steps are bounded and amounts are syntactic demo fixtures",()=>{assert.equal(nextStep(3,1),3);assert.equal(nextStep(0,-1),0);for(const x of ["0","-1","1.234","1e4",""," 2","NaN"])assert.equal(normalizeAmount(x),null);for(const x of ["1","1.25","2400.00"])assert.equal(normalizeAmount(x),x);});
