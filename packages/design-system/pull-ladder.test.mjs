import test from "node:test";
import assert from "node:assert/strict";
import {pullStage,pullAction} from "./pull-ladder.mjs";
test("thresholds, reversal hysteresis and third-stage intent",()=>{assert.equal(pullStage(63),0);assert.equal(pullStage(64),1);assert.equal(pullStage(144,1),2);assert.equal(pullStage(224,2),3);assert.equal(pullStage(218,3),3);assert.equal(pullStage(211,3),2);assert.equal(pullStage(130,2),1);assert.equal(pullStage(51,1),0);assert.equal(pullAction(0),null);assert.equal(pullAction(1),"refresh");assert.equal(pullAction(2),"home");assert.equal(pullAction(3),"reload");});
