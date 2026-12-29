// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { timelineDrivers, runTimelines } from "./index.mjs";
const fixture = () =>
  JSON.parse(readFileSync(new URL("../examples/timelines.json", import.meta.url)));
test("all subsets recover the observed gap and attribute higher-order interactions", () => {
  const c = fixture(),
    at = timelineDrivers(c, 1);
  const end = at();
  assert.equal(end.combinations, 8);
  assert.equal(end.jointEffect, 6);
  assert.deepEqual(
    end.rows.map((r) => r.contribution),
    [19 / 3, 16 / 3, 16 / 3],
  );
  assert.deepEqual(
    end.interactions.map((r) => r.effect),
    [3, 1, 1, 1],
  );
  assert.equal(end.rows[0].alone, 5);
  assert.equal(end.rows[0].leaveOut, 8);
  assert.equal(end.highest.value, 41);
  const report = runTimelines(c);
  for (let i = 0; i <= c.graph.steps; i++) {
    const r = at(i);
    assert.equal(r.outcome, report.paths[2].values[i]);
    assert.ok(Math.abs(r.rows.reduce((a, b) => a + b.contribution, 0) - r.delta) < 1e-9);
    if (i <= c.fork) assert.ok(r.rows.every((v) => v.contribution === 0));
  }
  c.branches[1].changes.reverse();
  assert.deepEqual(timelineDrivers(c, 1)().rows, end.rows);
  assert.deepEqual(at(), end);
});
test("negative impacts, unchanged inputs and invalid selections", () => {
  const c = fixture();
  c.metric = "town.water";
  const r = timelineDrivers(c)();
  assert.ok(r.delta < 0);
  assert.equal(r.rows[0].contribution, r.delta);
  assert.equal(r.jointEffect, 0);
  c.branches[0].changes[0].value = 7;
  assert.equal(timelineDrivers(c)().rows[0].contribution, 0);
  assert.throws(() => timelineDrivers(c, 2));
  assert.throws(() => timelineDrivers(c)(13));
});
test("six settings, including a goal and memory, evaluate 64 combinations", () => {
  const c = fixture();
  c.graph = JSON.parse(readFileSync(new URL("../examples/resupply.json", import.meta.url)));
  c.metric = "north.kits";
  c.branches = [
    {
      name: "Policy",
      changes: ["amount", "minimum", "target", "memory", "amount", "target"].map((field, i) => ({
        rule: i < 4 ? 0 : 1,
        field,
        value: i + 1,
      })),
    },
  ];
  const r = timelineDrivers(c)();
  assert.equal(r.combinations, 64);
  assert.equal(r.outcome, runTimelines(c).ends.paths[1].final);
});
