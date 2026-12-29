// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sampleFutures } from "./index.mjs";
const timeline = JSON.parse(readFileSync(new URL("../examples/timelines.json", import.meta.url)));
const spec = {
  version: "futures-1",
  timeline,
  branch: 1,
  input: "lake.water",
  min: 80,
  max: 160,
  trials: 2000,
  seed: 42,
};
test("paired trials reuse identical draws and reproduce", () => {
  const result = sampleFutures(spec);
  assert.deepEqual(sampleFutures(spec), result);
  assert.equal(
    result.pairs.reduce((a, r) => a + r.count, 0),
    2000,
  );
  assert.equal(result.ends.distinct, 81);
  assert.equal(sampleFutures({ ...spec, min: 120, max: 120 }).ends.median, 17);
  assert.throws(() => sampleFutures({ ...spec, min: 161 }));
  assert.throws(() => sampleFutures({ ...spec, input: "missing" }));
});
