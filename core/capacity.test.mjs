// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { shareCapacity, runCapacity, runNetwork } from "./index.mjs";
const example = (name) =>
  JSON.parse(readFileSync(new URL("../examples/" + name + ".json", import.meta.url)));
test("proportional dispatch conserves whole units", () => {
  assert.deepEqual(shareCapacity([1, 1, 1], 2), [1, 1, 0]);
  assert.deepEqual(shareCapacity([1, 4], 10), [1, 4]);
  assert.throws(() => shareCapacity([-1], 2));
});
test("maintenance lasts full steps and queue reconciles", () => {
  const c = example("capacity"),
    r = runCapacity(c);
  assert.equal(r.ends.completed + r.ends.waiting, r.ends.arrivals);
  assert.equal(r.ends.waiting, 265);
  assert.deepEqual(
    r.frames.slice(4, 8).map((f) => f.sites[1].down),
    [false, true, true, false],
  );
  assert.throws(() => runCapacity({ ...c, repair: 0 }));
  assert.deepEqual(runCapacity({ ...c, ticks: 10 }).frames, r.frames.slice(0, 10));
});
test("bridge underwriting is bounded and new equity is funded", () => {
  const c = example("network");
  assert.deepEqual(runNetwork(c).frames, runNetwork({ ...c, recovery: false }).frames);
  const r = runNetwork({ ...c, recovery: true, rent: 1500 });
  assert.ok(r.frames.some((f) => f.firms.some((n) => n.entered)));
  assert.equal(
    r.frames.at(-1).books.households.investments,
    r.journal.filter((e) => e.debit === "investments").length * 3400,
  );
  for (const f of r.frames) {
    assert.equal(
      f.finance.bridgeCapital + c.capital * f.finance.bridges.filter(Boolean).length,
      c.capital * 4,
    );
    assert.ok(f.finance.offers.every((v) => v >= 0 && v <= 1));
  }
});
