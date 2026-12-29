// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
test("historical benchmarks reconcile every held-out observation", () => {
  const { reports } = JSON.parse(
    execFileSync(process.execPath, [
      fileURLToPath(new URL("../examples/history/run.mjs", import.meta.url)),
      "--json",
    ]),
  );
  assert.equal(reports.length, 4);
  for (const { config, ends, rows, selection } of reports) {
    const held = rows.filter((r) => r.t >= config.split);
    assert.equal(held.length, 84);
    assert.equal(held.at(-1).t, 251);
    for (const policy of Object.keys(ends.costs)) {
      if (policy !== "simulation") assert.ok(selection[ends.reference] <= selection[policy]);
      const total = held.reduce((s, row) => {
        const gap = row.plans[policy] - config.values[row.t];
        return s + (gap < 0 ? -3 * gap : gap);
      }, 0);
      assert.equal(ends.costs[policy], total);
    }
  }
});
