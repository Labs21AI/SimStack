// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { expansion } from "../examples/history/panel.mjs";
import { reserved,validatePanel } from "../examples/history/validation.mjs";

test("preserve the frozen negative result and report action differences",()=>{
  assert.equal(reserved.length,4);
  assert.ok(reserved.every(id=>!expansion.includes(id)));
  const r=validatePanel();
  assert.equal(r.primary,"vsGreedy");
  assert.equal(r.passed,false);
  assert.ok(Math.abs(r.vsGreedy.mean+0.012783763186860475)<1e-10);
  assert.deepEqual(r.differences.map(d=>d.changed.length),[0,0,0,3]);
  assert.ok(r.differences[3].changed.every(d=>d.extraCost>0));
});
