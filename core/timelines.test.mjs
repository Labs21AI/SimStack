// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runTimelines, runGraph } from "./index.mjs";
const example = (name) =>
  JSON.parse(readFileSync(new URL("../examples/" + name + ".json", import.meta.url)));
test("alternative histories share the fork, then diverge independently", () => {
  const c = example("timelines"),
    r = runTimelines(c);
  assert.deepEqual(
    r.ends.paths.map((x) => [x.final, x.delta, x.firstDifference]),
    [
      [24, 0, null],
      [27, 3, 10],
      [41, 17, 5],
    ],
  );
  for (const p of r.paths) assert.deepEqual(p.values.slice(0, 5), r.paths[0].values.slice(0, 5));
  assert.deepEqual(c, example("timelines"));
  assert.deepEqual(runTimelines({ ...c, branches: c.branches.toReversed() }).paths[1], r.paths[2]);
  assert.deepEqual(runTimelines(r.config), r);
});
test("unchanged forks retain the agent forecast, opening balance and last delivery", () => {
  const graph = example("resupply");
  for (const fork of [0, 1, 2, 4, 23]) {
    const r = runTimelines({
      version: "timelines-1",
      graph,
      metric: "north.kits",
      fork,
      branches: [{ name: "same", changes: [{ rule: 0, field: "target", value: 20 }] }],
    });
    assert.deepEqual(r.paths[0].values, r.paths[1].values);
  }
  const c = {
    version: "timelines-1",
    graph,
    metric: "north.kits",
    fork: 1,
    branches: [{ name: "double", changes: [{ rule: 0, field: "memory", value: 0 }] }],
  };
  assert.equal(runTimelines(c).paths[1].values[2], 20);
});
test("opening interventions reproduce a full independent run", () => {
  const c = example("timelines");
  c.fork = 0;
  const alt = structuredClone(c.graph);
  alt.rules[0].amount = 4;
  assert.deepEqual(
    runTimelines(c).paths[1].values.slice(1),
    runGraph(alt).frames.map((f) => f.state.farm.fruit),
  );
});
test("invalid fields, horizons, names, metrics and duplicate edits fail closed", () => {
  for (const edit of [
    (c) => (c.fork = 12),
    (c) => (c.fork = -1),
    (c) => (c.metric = "farm.unknown"),
    (c) => (c.branches[0].name = "baseline"),
    (c) => (c.branches[0].changes[0].field = "__proto__"),
    (c) => (c.branches[0].changes[0].value = -2),
    (c) => (c.branches[0].changes[0].field = "target"),
    (c) => c.branches[0].changes.push(c.branches[0].changes[0]),
  ]) {
    const c = example("timelines");
    edit(c);
    assert.throws(() => runTimelines(c));
  }
});
