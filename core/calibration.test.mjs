// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calibrateGraph } from "./index.mjs";
const timeline = JSON.parse(readFileSync(new URL("../examples/timelines.json", import.meta.url)));
const spec = {
  version: "calibration-1",
  graph: timeline.graph,
  rule: 0,
  metric: "town.water",
  observations: [6, 12, 18, 24, 30, 36],
  holdout: 2,
  min: 1,
  max: 10,
};
test("calibration locks parameters before evaluating future errors", () => {
  const r = calibrateGraph(spec).ends;
  assert.equal(r.amount, 6);
  assert.equal(r.holdoutMAE, 0);
  assert.equal(r.naiveMAE, 9);
  assert.equal(r.originalMAE, 5.5);
  const shifted = calibrateGraph({ ...spec, observations: [6, 12, 18, 24, 24, 24] }).ends;
  assert.equal(shifted.amount, 6);
  assert.equal(shifted.holdoutMAE, 9);
  assert.equal(shifted.naiveMAE, 0);
  assert.throws(() => calibrateGraph({ ...spec, holdout: 5 }));
  assert.throws(() => calibrateGraph({ ...spec, observations: [1, 2, null, 4, 5] }));
});
