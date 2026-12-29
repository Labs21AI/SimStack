// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { compareRamps } from "./index.mjs";
const spec = {
  version: "replay-1",
  start: 90,
  split: 110,
  values: Array.from({ length: 144 }, (_, i) => 50 + (i % 13)),
  penalty: 3,
};
test("three-step decisions respect information lag and monthly ramp", () => {
  const a = compareRamps(spec),
    b = compareRamps({ ...spec, values: spec.values.map((x, i) => (i < 107 ? x : 999)) });
  assert.deepEqual(a.rows[0].levels, b.rows[0].levels);
  assert.notEqual(a.ends.costs.lookahead, b.ends.costs.lookahead);
  for (const k in a.ends.costs) {
    let previous = a.ends.initial,
      total = 0;
    for (const r of a.rows) {
      const x = r.levels[k];
      assert.ok(x >= 0 && Math.abs(x - previous) <= a.ends.move + 1e-10);
      total += Math.max(x - r.observed, 3 * (r.observed - x));
      previous = x;
    }
    assert.equal(total, a.ends.costs[k]);
  }
});
test("no fabricated advantage on constant demand", () => {
  const a = compareRamps({ ...spec, values: Array(144).fill(50) });
  assert.equal(a.ends.vsGreedy, null);
  assert.equal(a.ends.costs.lookahead, 0);
});
import { auditRamps } from "./index.mjs";
test("paired planning comparisons agree with individual losses", () => {
  const data = { ...spec, values: spec.values.slice(0, 134) };
  const a = auditRamps([data]);
  assert.ok(Math.abs(a.vsGreedy.mean - a.domains[0].vsGreedy) < 1e-10);
  assert.throws(() => auditRamps([spec]));
  assert.throws(() => compareRamps(data, -1));
});
