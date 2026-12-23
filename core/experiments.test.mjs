// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { experiment } from "./index.mjs";
import { readFileSync } from "node:fs";
const fixture = () => JSON.parse(readFileSync(new URL("../examples/staffing.json", import.meta.url)));
test("grid includes baseline, paired effect and exact deterministic sensitivity", () => {
  const s = fixture();
  s.model.rules = [["set", "profit", "price + 2 * staff + uniform(0,1)"]];
  s.model.steps = 1;
  s.axes[1].values = [40, 45, 50, 55];
  s.axes[0].values = [2, 4, 4];
  const result = experiment(s);
  assert.equal(result.ranked.length, 12);
  assert.deepEqual(result.check.selected.point, { staff: 4, price: 55 });
  assert.ok(Math.abs(result.check.improvement - 12) < 1e-9);
  assert.ok(result.check.standardError < 1e-10);
  assert.equal(result.sensitivity[0].state, "price");
  assert.notEqual(result.ranked[0].mean, result.check.selected.mean);
  assert.deepEqual(result, experiment(s));
});
test("minimization has lower-is-better goal and positive savings", () => {
  const s = fixture();
  s.model.rules = [["set", "profit", "staff"]];
  s.direction = "min";
  s.goal = 2;
  const r = experiment(s);
  assert.equal(r.check.selected.goalRate, 1);
  assert.equal(r.check.baseline.goalRate, 0);
  assert.ok(Math.abs(r.check.improvement - 1) < 1e-10);
  assert.equal(r.check.selected.point.price, 45);
});
test("reject invalid axes and costly grids", () => {
  const s = fixture();
  for (const axes of [
    [],
    [s.axes[0], s.axes[0]],
    [{ state: "missing", values: [1] }],
    s.axes.map((a) => ({ ...a, values: Array.from({ length: 20 }, (_, i) => i) })),
  ])
    assert.throws(() => experiment({ ...s, axes }));
});
