// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runNetwork } from "./index.mjs";
const config = JSON.parse(readFileSync(new URL("../examples/network.json", import.meta.url)));
test("opening draws replay independently of horizon and reject scripted events", () => {
  const short = runNetwork({ ...config, quarters: 24 });
  assert.deepEqual(short.frames, runNetwork(config).frames.slice(0, 24));
  for (const patch of [{ shock: 20 }, { capital: 0 }, { ltv: 101 }, { seed: -1 }, { feedback: 1 }])
    assert.throws(() => runNetwork({ ...config, ...patch }));
});
test("claims reconcile in each wave and payroll settlement conserves cash", () => {
  const { frames } = runNetwork(config);
  assert.deepEqual(
    frames[19].finance.cascade.map((e) => e.wave),
    [0, 1],
  );
  for (const { finance, bank, loans, firms, output } of frames) {
    assert.equal(bank + loans, 40000);
    assert.equal(
      output,
      firms.reduce((n, f) => n + f.jobs, 0),
    );
    assert.ok(finance.capacity >= 0 && finance.capacity <= 1);
    for (const b of finance.banks) {
      assert.equal(b.claims, finance.banks[(b.id + 3) % 4].owed);
      assert.ok(
        Math.abs(b.buffer - (b.opening + b.margin - b.loss - b.peerLoss + b.relief)) < 1e-8,
      );
      if (b.failed) assert.equal(b.offer, 0);
    }
  }
});
test("transmission switches isolate credit, claims and price dynamics", () => {
  const run = (p) => runNetwork({ ...config, ...p }).frames;
  assert.ok(run({ exposure: 0 }).every((f) => f.finance.peerLoss === 0));
  assert.ok(run({ feedback: false })[19].output > run({})[19].output);
  assert.equal(run({ momentum: 0 }).at(-1).finance.failures, 0);
});
