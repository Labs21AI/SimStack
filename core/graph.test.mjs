// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runGraph, validateGraph } from "./index.mjs";
const model = (name = "water") =>
  JSON.parse(readFileSync(new URL("../examples/" + name + ".json", import.meta.url)));
test("different domains share replay and threshold semantics", () => {
  const a = runGraph(model());
  assert.deepEqual(a, runGraph(a.config));
  assert.equal(a.ends.state.farm.fruit, 24);
  assert.equal(a.frames[0].state.farm.fruit, 0);
  assert.equal(a.frames[1].state.farm.fruit, 3);
  assert.equal(runGraph(model("attention")).ends.state.community.members, 44);
  assert.deepEqual(a.frames.slice(0, 5), runGraph({ ...model(), steps: 5 }).frames);
});
test("no same-step spending or double allocation even around a cycle", () => {
  const c = model();
  c.rules = c.rules.slice(0, 2);
  c.rules[1].minimum = 0;
  c.entities[0].attributes.water = 8;
  c.rules.push({ ...c.rules[0], from: "town", to: "lake", minimum: 0 });
  const r = runGraph(c);
  assert.deepEqual(
    r.frames[0].events.map((x) => x.moved),
    [7, 1, 0],
  );
  for (const f of r.frames)
    assert.equal(
      Object.values(f.state).reduce((s, n) => s + n.water, 0),
      8,
    );
  assert.deepEqual(runGraph({ ...c, entities: c.entities.reverse() }).frames, r.frames);
});
test("invalid references, unsafe attributes, code and excessive inputs fail closed", () => {
  for (const change of [
    (c) => (c.steps = 366),
    (c) => (c.rules[0].amount = -2),
    (c) => (c.entities[0].id = "constructor"),
    (c) => (c.rules[0].watch = "toString"),
    (c) => (c.rules[0].to = "missing"),
    (c) => (c.rules[0].script = "invalid"),
    (c) => c.entities.push(c.entities[0]),
    (c) => (c.rules[0].kind = "unknown"),
  ]) {
    const c = model();
    change(c);
    assert.throws(() => validateGraph(c));
  }
});
