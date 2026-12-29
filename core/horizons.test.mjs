// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { compareHorizons,rankMoves } from "./horizons.mjs";
import { compareRamps } from "./ramp.mjs";
import { loadPanel } from "../examples/history/panel.mjs";
const [spec]=loadPanel(["IMPCA"]);
test("independent decisions give planning no advantage",()=>{
  const run=compareHorizons(spec,false);
  assert.deepEqual(run.savings,[0,0,0]);
});
test("linked endpoints reproduce existing historical plans",()=>{
  const base=compareRamps(spec);
  const run=compareHorizons(spec);
  assert.equal(run.totals[0],base.ends.costs.greedy);
  assert.equal(run.totals[2],base.ends.costs.lookahead);
});
test("anticipated demand can justify a higher first move",()=>{
  assert.equal(rankMoves(10,2,[[10,20,20]],3,1)[0].action,0);
  assert.equal(rankMoves(10,2,[[10,20,20]],3,3)[0].action,1);
  assert.throws(()=>rankMoves(10,2,[[10]],3,3));
});
