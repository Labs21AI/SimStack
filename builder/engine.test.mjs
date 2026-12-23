// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { execute } from "./engine.mjs";

const base = {
  version: 1,
  name: "Inventory",
  unit: "days",
  steps: 3,
  seed: 42,
  runs: 1,
  metric: "stock",
  states: [
    ["stock", 5],
    ["shipped", 0],
  ],
  rules: [["move", "stock", "3", "shipped"]],
};
test("transfers are bounded and conserve stock", () => {
  const { ends, path } = execute(base);
  assert.deepEqual(
    path.map((p) => p.mean),
    [5, 2, 0, 0],
  );
  assert.equal(ends.stock + ends.shipped, 5);
});
test("events run once and rule order matters", () => {
  const rules = [
    ["event", "stock", "5", 2],
    ["set", "stock", "stock * 2"],
  ];
  assert.deepEqual(
    execute({ ...base, rules }).path.map((p) => p.mean),
    [5, 10, 30, 60],
  );
  assert.equal(execute({ ...base, rules: rules.reverse() }).ends.stock, 50);
});
test("conditional evaluation, clock, arithmetic and precedence", () => {
  const rules = [["add", "stock", "if(tick > 1, -1 + 2 * min(2, stock), 7)"]];
  assert.equal(execute({ ...base, rules }).ends.stock, 18);
});
test("fixed seeds replay a distribution without mutating the model", () => {
  const m = { ...base, runs: 50, rules: [["add", "stock", "uniform(-1, 1)"]] };
  const snapshot = structuredClone(m);
  const run = execute(m);
  assert.deepEqual(run, execute(m));
  assert.deepEqual(snapshot, m);
  assert.notDeepEqual(run.path, execute({ ...m, seed: 123 }).path);
  assert.ok(run.path[3].low < run.path[3].high);
});
test("invalid expressions and excessive work fail before rendering", () => {
  for (const expr of ["foo", "stock.x", "1 / 0", "alert(1)", "(1 + 2", "1 2", "1;2", "Math.random()"]) {
    assert.throws(() => execute({ ...base, rules: [["add", "stock", expr]] }));
  }
  assert.throws(() => execute({ ...base, rules: [["event", "stock", "5", 8]] }));
  assert.throws(() =>
    execute({ ...base, runs: 1000, steps: 500, rules: Array(10).fill(base.rules[0]) }),
  );
});

import { worldModel } from "./engine.mjs";
const line = {
  version: "world-1",
  name: "Packaging",
  item: "units",
  steps: 5,
  unit: "hours",
  nodes: ["input", "hub", "output"].map((role, i) => ({
    id: "n" + i,
    label: "Station " + i,
    role,
    stock: 0,
    rate: i ? 0 : 10,
  })),
  links: [
    { from: "n1", to: "n2", limit: 6, stop: 2, length: 2 },
    { from: "n0", to: "n1", limit: 8, stop: 0, length: 0 },
  ],
};
test("multi-stage links preserve units at every tick, including pauses", () => {
  const { history } = execute(worldModel(line), { capture: true });
  assert.deepEqual(
    history.map((x) => x.delivered),
    [0, 6, 6, 6, 12, 18],
  );
  history.forEach(({ n0, n1, n2 }, t) => assert.equal(n0 + n1 + n2, 10 * t));
});
test("invalid links and disconnected destinations", () => {
  assert.equal(execute(worldModel({ ...line, links: [] })).ends.delivered, 0);
  for (const to of ["n0", "n1", "n7"])
    assert.throws(() => worldModel({ ...line, links: [{ ...line.links[0], to }] }));
  assert.throws(() => worldModel({ ...line, links: line.links.concat(line.links) }));
});
