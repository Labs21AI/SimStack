// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compileHierarchy, runHierarchy, runGraph } from "./index.mjs";
const example = () =>
  JSON.parse(readFileSync(new URL("../examples/islands.json", import.meta.url)));
test("parent totals reconcile without double counting and flattened replay agrees", () => {
  const r = runHierarchy(example());
  const replay = runGraph(r.graph);
  for (const f of r.frames) {
    assert.deepEqual(f.state, replay.frames[f.tick - 1].state);
    for (const n of r.nodes.filter((n) => n.children.length)) {
      for (const m of r.config.metrics)
        assert.equal(
          f.totals[n.id][m],
          n.children.reduce((s, k) => s + f.totals[k][m], 0),
        );
    }
    // Water is either present or consumed by a productive step.
    assert.equal(f.totals.islands.water + (f.totals.islands.food / 6) * 4, 268 + 18 * f.tick);
  }
});
test("local edits transmit through a constrained link to another region", () => {
  const c = example(),
    a = runHierarchy(c);
  c.root.children[0].children[0].values.pump = 10;
  const b = runHierarchy(c);
  assert.equal(a.ends.totals.islands.food, 480);
  assert.equal(b.ends.totals.islands.food, 462);
  assert.equal(b.ends.totals.north.food, 240);
  assert.equal(b.ends.totals.southB.food, 102);
  assert.equal(a.ends.transfers.at(-1).total, 40);
  assert.equal(b.ends.transfers.at(-1).total, 10);
  assert.equal(c.modules[0].graph.rules[1].amount, 12);
  assert.deepEqual(runHierarchy(b.config), b);
});
test("reject invalid structure and links", () => {
  for (const mutation of [
    (c) => (c.links[0].to = "northPlant.supply"),
    (c) => (c.links[0].from = "unknown.value"),
    (c) => (c.root.children[1].id = "north"),
    (c) => (c.steps = 0),
    (c) => (c.metrics = ["missing"]),
    (c) => (c.root.children[0].children[0].ref = "missing"),
    (c) =>
      (c.modules[1].ports[0] = {
        key: "intake",
        entity: "fields",
        attribute: "food",
        direction: "in",
      }),
  ]) {
    const c = example();
    mutation(c);
    assert.throws(() => compileHierarchy(c));
  }
});
