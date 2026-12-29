// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { replayHistory } from "./index.mjs";
const spec = {
  version: "replay-1",
  start: 100,
  split: 120,
  penalty: 3,
  values: Array.from({ length: 160 }, (_, i) => 100 + (i % 11)),
};
test("decisions cannot read the unavailable tail or change the locked comparator", () => {
  const a = replayHistory(spec),
    b = replayHistory({ ...spec, values: spec.values.map((x, i) => (i < 120 ? x : 900)) });
  assert.deepEqual(
    a.rows.slice(0, 24).map((r) => r.plans),
    b.rows.slice(0, 24).map((r) => r.plans),
  );
  assert.equal(a.ends.reference, b.ends.reference);
  assert.equal(a.ends.months, 40);
  assert.notEqual(a.ends.costs.simulation, b.ends.costs.simulation);
});
test("zero loss has no relative score and short or missing histories fail", () => {
  const flat = replayHistory({ ...spec, values: Array(160).fill(100) });
  assert.equal(flat.ends.improvement, null);
  assert.throws(() => replayHistory({ ...spec, start: 80 }));
  assert.throws(() => replayHistory({ ...spec, values: Array(160) }));
  assert.throws(() => replayHistory({ ...spec, penalty: 0 }));
});
test("selection cannot use the three unreleased months at the test boundary", () => {
  const a = replayHistory(spec),
    b = replayHistory({ ...spec, values: spec.values.map((x, i) => (i < 117 ? x : 999)) });
  assert.deepEqual(a.selection, b.selection);
  assert.deepEqual(a.rows[20].plans, b.rows[20].plans);
});
