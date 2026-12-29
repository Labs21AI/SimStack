// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compareCapacity, allocateTiers, runCapacity, runNetwork } from "./index.mjs";
const example = (name) =>
  JSON.parse(readFileSync(new URL("../examples/" + name + ".json", import.meta.url)));
test("service order and proportional ties", () => {
  assert.deepEqual(allocateTiers([10, 8, 4], 6, [2, 1, 1]), [0, 4, 2]);
  assert.deepEqual(allocateTiers([10, 8, 4], 14, [2, 1, 1]), [2, 8, 4]);
  assert.throws(() => allocateTiers([1], 1, []));
});
test("work travels one link per step and terminates exactly once", () => {
  const c = example("fulfillment"),
    r = runCapacity(c);
  assert.deepEqual(
    r.frames.slice(0, 3).map((f) => f.completed),
    [0, 0, 42],
  );
  for (const f of r.frames)
    assert.equal(
      r.frames.slice(0, f.tick).reduce((s, x) => s + x.completed, 0) + f.waiting + f.transit,
      f.tick * 42,
    );
  assert.deepEqual(
    compareCapacity(c).map((x) => x.gain),
    [138, 0, 0],
  );
  assert.equal(c.sites[1].capacity, 42);
  c.sites[2].next = 0;
  assert.throws(() => runCapacity(c), /Loops/);
  c.sites[2].next = 3;
  assert.throws(() => runCapacity(c));
});
test("mortgage protection conserves losses and dealer cash, junior absorbs first", () => {
  const c = example("network");
  assert.deepEqual(runNetwork(c).frames, runNetwork({ ...c, securitize: false }).frames);
  let covered = 0;
  for (const { finance: a } of runNetwork({ ...c, securitize: true }).frames) {
    const p = a.pool;
    covered += p.covered;
    assert.ok(Math.abs(covered + p.junior + p.mezzanine + p.senior - 140) < 1e-8);
    assert.ok(Math.abs(a.grossLoss - a.loss - p.covered) < 1e-8);
    assert.ok(Math.abs(p.cash + 5 - p.debt) < 1e-8);
    assert.ok(p.rollover >= 0 && p.rollover <= 1);
    if (p.senior < 120) assert.equal(p.mezzanine, 0);
    if (p.mezzanine < 12) assert.equal(p.junior, 0);
  }
  assert.ok(covered > 20);
});
