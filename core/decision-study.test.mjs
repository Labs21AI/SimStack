// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { sampleDecision } from "../examples/decision-cases.mjs";

test("outcome innovations and misspecification stay outside decision features",()=>{
  for(const level of [0,1,2,3]){
    const a=sampleDecision(321,123,level);
    const b=sampleDecision(321,456,level,true);
    assert.deepEqual(a.features,b.features);
    assert.deepEqual(a.projections,b.projections);
    assert.deepEqual(a,sampleDecision(321,123,level));
    assert.notDeepEqual(a.actual,b.actual);
    assert.equal(a.features.length,31);
  }
});

test("all levels reuse the same demand forecast",()=>{
  const base=sampleDecision(90,80,0);
  for(const level of [1,2,3]){
    const other=sampleDecision(90,80,level);
    assert.deepEqual(base.features.slice(7),other.features.slice(7));
  }
});
