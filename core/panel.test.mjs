// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { expansion, loadPanel, evaluatePanel } from "../examples/history/panel.mjs";

test("expansion covers five distinct aligned series with matched comparisons", () => {
  assert.throws(() => loadPanel(["IMPCA","IMPCA"]));
  assert.throws(() => loadPanel(["../README"]));
  const report = evaluatePanel(expansion);
  for (const key of ["monthly","vsGreedy","vsPoint"]) {
    assert.equal(report[key].impact.length, 5);
    assert.equal(report[key].withoutYear.length, 7);
    assert.ok(report[key].impact.every(Number.isFinite));
  }
});
