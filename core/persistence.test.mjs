// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runPersistent } from "./index.mjs";
const timeline = JSON.parse(readFileSync(new URL("../examples/timelines.json", import.meta.url)));
const graph = timeline.graph;
graph.rules[0].goal = { target: 90, memory: 60 };
const spec = { version: "persistent-1", graph, steps: 130 };
test("split run preserves forecasts and settlement across batch boundaries", () => {
  const checkpoint = JSON.parse(JSON.stringify(runPersistent({ ...spec, steps: 5 }).checkpoint));
  assert.deepEqual(
    runPersistent({ ...spec, steps: 125, checkpoint }).checkpoint,
    runPersistent(spec).checkpoint,
  );
  assert.throws(() => runPersistent({ ...spec, checkpoint: { ...checkpoint, events: [] } }));
  assert.throws(() => runPersistent({ ...spec, steps: 100001 }));
});
test("128 entities and bounded report", () => {
  const entities = Array.from({ length: 128 }, (_, i) => ({ ...graph.entities[0], id: "e" + i }));
  const result = runPersistent({ ...spec, graph: { ...graph, entities, rules: [] }, steps: 100 });
  assert.equal(Object.keys(result.ends.state).length, 128);
  assert.equal(result.frames, undefined);
});
