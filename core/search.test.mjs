// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { optimizeTimeline } from "./index.mjs";
const timeline = JSON.parse(readFileSync(new URL("../examples/timelines.json", import.meta.url)));
const spec = { version: "search-1", timeline, branch: 1, direction: "max", divisions: 1 };
test("bounded grid, feasibility and direction", () => {
  assert.equal(optimizeTimeline(spec).ends.best.score, 41);
  assert.equal(optimizeTimeline({ ...spec, direction: "min" }).ends.best.score, 24);
  const limit = (n) =>
    optimizeTimeline({ ...spec, guard: { metric: "town.water", test: "atLeast", limit: n } });
  assert.equal(limit(75).ends.best.score, 33);
  assert.equal(limit(100).ends.best, null);
  assert.throws(() => optimizeTimeline({ ...spec, divisions: 0 }));
});
