// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runAutopilot, runDecisionAgent, runTimelines } from "./index.mjs";
const timeline = JSON.parse(readFileSync(new URL("../examples/timelines.json", import.meta.url)));
const spec = { version: "autopilot-1", timeline, rounds: 4, direction: "max" };
test("offline planner selects interval maxima and preserves prefix", () => {
  const r = runAutopilot(spec);
  assert.equal(r.values.length, 13);
  assert.deepEqual(r.values.slice(0, 5), runTimelines(timeline).paths[0].values.slice(0, 5));
  for (const d of r.decisions)
    assert.equal(r.values[d.through], Math.max(...d.options.map((o) => o.projected)));
  assert.throws(() => runAutopilot({ ...spec, rounds: 9 }));
});
test("external choices cannot mutate the menu or invent actions", async () => {
  const t = structuredClone(timeline);
  t.graph.rules[0].goal = { target: 72, memory: 70 };
  const r = await runDecisionAgent({ ...spec, timeline: t }, (menu) => {
    menu.options[2].projected = -999;
    return { choice: 2, reason: "Always upgrade" };
  });
  assert.deepEqual(r.values, runTimelines(t).paths[2].values);
  assert.notEqual(r.decisions[0].options[2].projected, -999);
  await assert.rejects(runDecisionAgent(spec, () => ({ choice: 3, reason: "unknown" })));
  await assert.rejects(runDecisionAgent(spec, () => ({ choice: 0, reason: "extra", code: true })));
});
test("switching batch size beats either fixed plan in the workshop", () => {
  const demo = JSON.parse(
    readFileSync(new URL("../examples/workshop-autopilot.json", import.meta.url)),
  );
  const { ends } = runAutopilot(demo);
  assert.deepEqual(ends.choices, [0, 1]);
  assert.equal(ends.final, 5);
  assert.deepEqual(
    ends.fixed.map((f) => f.final),
    [3, 4],
  );
});
