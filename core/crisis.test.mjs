// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { diagnoseNetwork, runNetwork } from "./index.mjs";
const config = JSON.parse(readFileSync(new URL("../examples/network.json", import.meta.url)));
test("diagnosis is read-only and cannot use events past the horizon", () => {
  const run = runNetwork(config),
    copy = structuredClone(run);
  assert.equal(diagnoseNetwork({ frames: run.frames.slice(0, 19) }).episode, null);
  assert.deepEqual(diagnoseNetwork(run).episode, {
    peak: 16,
    losses: 18,
    fall: 19,
    failure: 20,
    credit: 20,
    confirmed: 20,
  });
  assert.deepEqual(run, copy);
  assert.equal(diagnoseNetwork(runNetwork({ ...config, feedback: false })).episode, null);
});
test("housing and output declines alone do not qualify", () => {
  for (const edit of [
    (f) => (f.finance.cascade = []),
    (f) => (f.finance.loss = 0),
    (f) => (f.finance.capacity = 1),
    (f) => (f.output = 400),
    (f) => (f.finance.price = 90),
  ]) {
    const run = runNetwork(config);
    run.frames.forEach(edit);
    assert.equal(diagnoseNetwork(run).episode, null);
  }
});
test("secondary failures are distinct from joint exposure", () => {
  const baseline = diagnoseNetwork(runNetwork(config));
  const isolated = diagnoseNetwork(runNetwork({ ...config, exposure: 0 }));
  assert.equal(baseline.secondary, 2);
  assert.equal(isolated.secondary, 0);
  assert.ok(isolated.episode);
});
