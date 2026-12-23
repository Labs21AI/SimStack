// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runPopulation } from "./index.mjs";
const p = JSON.parse(readFileSync(new URL("../examples/commuters.json", import.meta.url)));
test("replays, preserves counts, respects every option capacity", () => {
  const r = runPopulation(p);
  assert.deepEqual(r, runPopulation(p));
  for (const row of r.rounds) {
    assert.equal(
      row.requested.reduce((a, b) => a + b),
      p.people,
    );
    row.accepted.forEach((n, i) => assert.equal(n, Math.min(p.options[i].capacity, row.requested[i])));
  }
  assert.equal(r.ends.served + r.ends.missed, p.people * p.steps);
  assert.equal(
    r.groups.reduce((a, b) => a + b.served, 0),
    r.ends.served,
  );
});
test("peer choices lag by a round and inspectors have no effect", () => {
  const r = runPopulation(p),
    other = runPopulation(p, { inspect: r.person.peer });
  assert.deepEqual(r.ends, other.ends);
  assert.notEqual(r.person.id, r.person.peer);
  r.person.trace.forEach((row, i) =>
    assert.equal(row.peerChoice, i ? other.person.trace[i - 1].choice : -1),
  );
  for (const [key, v] of [
    ["memory", 0],
    ["influence", 0],
    ["budgetShare", 100],
  ])
    assert.notDeepEqual(runPopulation({ ...p, [key]: v }).rounds, r.rounds);
});
test("rejects invalid configurations", () => {
  for (const patch of [{ steps: 0 }, { influence: 61 }, { options: [] }, { people: 100000, steps: 100 }])
    assert.throws(() => runPopulation({ ...p, ...patch }));
});
