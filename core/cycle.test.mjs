// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runCycle, cycleEpisodes } from "./index.mjs";
const c = JSON.parse(readFileSync(new URL("../examples/cycle.json", import.meta.url)));

test("classifier ignores warmup, tracks gradual slides and requires a sustained recovery", () => {
  const count = (...values) =>
    cycleEpisodes([300, 200, 100, 50, ...values].map((output, i) => ({ output, quarter: i + 1 })));
  assert.deepEqual(count(100, 90, 91, 92), []);
  assert.deepEqual(count(100, 99, 98, 97), []);
  assert.deepEqual(count(100, 99, 97, 95, 103, 90, 100, 101), [
    { peak: 5, level: 100, confirmed: 8, low: 90, trough: 10, recovered: 12 },
  ]);
  assert.equal(count(100, 97, 93, 101)[0].recovered, null);
});
test("fixed rules produce a contraction, a recovery and an unresolved second episode", () => {
  const { frames, ends } = runCycle(c);
  assert.deepEqual(ends.episodes[0], {
    peak: 9,
    level: 378,
    confirmed: 11,
    trough: 14,
    low: 209,
    recovered: 19,
  });
  assert.equal(ends.episodes[1].recovered, null);
  assert.equal(frames[13].sales, 287);
  assert.ok(frames[13].inventory < frames[12].inventory);
  assert.equal(runCycle({ ...c, spending: 95 }).ends.episodes.length, 0);
  assert.equal(runCycle({ ...c, credit: 25 }).ends.episodes[0].recovered, null);
});
test("runs replay, lengthening the horizon leaves the prefix unchanged and CLI accepts exported data", () => {
  const r = runCycle(c);
  assert.deepEqual(runCycle({ ...c, quarters: 160 }).frames.slice(0, c.quarters), r.frames);
  const path = fileURLToPath(new URL("./cli.mjs", import.meta.url));
  assert.deepEqual(
    JSON.parse(
      execFileSync(process.execPath, [path, "run", "-", "--summary"], { input: JSON.stringify(r) }),
    ),
    r.ends,
  );
});
test("ledgers, stock, loans and employment reconcile across policy limits", () => {
  for (let seed = 0; seed < 64; seed++) {
    const config = {
      ...c,
      seed,
      credit: seed & 1 ? 200 : 0,
      benefit: seed & 2 ? 100 : 0,
      spending: seed & 4 ? 100 : 0,
      lag: !!(seed & 8),
      tax: seed & 16 ? 100 : 0,
      adjustment: seed & 32 ? 100 : 0,
    };
    for (const f of runCycle(config).frames) {
      const books = Object.values(f.books);
      assert.equal(
        books.reduce((s, b) => s + b.cash, 0),
        113600,
      );
      assert.equal(f.output + f.unemployed, 400);
      assert.equal(f.books.bank.loans, f.loans);
      for (const b of books) assert.equal(b.assets, b.liabilities + b.equity);
      for (const firm of f.firms) {
        assert.equal(firm.opening + firm.jobs - firm.sold, firm.stock);
        assert.equal(firm.debt, f.books[firm.id].debt);
        assert.ok(firm.jobs <= firm.request);
      }
    }
  }
});
test("settings reject scheduled interventions and excessive work", () => {
  for (const change of [
    { quarters: 201 },
    { shock: 20 },
    { seed: -1 },
    { adjustment: 101 },
    { benefit: -5 },
    { lag: "yes" },
    { spending: 1.5 },
  ])
    assert.throws(() => runCycle({ ...c, ...change }));
});
