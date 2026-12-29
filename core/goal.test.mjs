// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runGraph, compareGraphAgents, previewProposal } from "./index.mjs";
const model = () => JSON.parse(readFileSync(new URL("../examples/resupply.json", import.meta.url)));
test("goals learn only from completed steps and replay without hidden state", () => {
  const c = model(),
    r = runGraph(c);
  assert.deepEqual(
    r.frames.slice(0, 2).map((f) => f.events[0].requested),
    [0, 9],
  );
  assert.equal(r.frames[1].events[0].forecast, -3);
  assert.equal(r.frames[0].events[0].observed, null);
  assert.deepEqual(r.frames.slice(0, 7), runGraph({ ...c, steps: 7 }).frames);
  assert.deepEqual(runGraph(r.config), r);
  assert.deepEqual(previewProposal({ model: c, assumptions: ["Demo"] }), r.ends);
  assert.equal(r.ends.limited, 0);
});
test("same conditions compare fixed, reactive and adaptive agents", () => {
  const c = model(),
    original = model();
  const { fixed, reactive, adaptive } = compareGraphAgents(c);
  assert.equal(reactive[0].meanGap, 6);
  assert.equal(adaptive[0].meanGap, 11 / 24);
  assert.equal(adaptive[1].meanGap, 7 / 24);
  assert.ok(fixed[0].meanGap > reactive[0].meanGap);
  assert.deepEqual(c, original);
  for (const r of c.rules) if (r.goal) r.goal.memory = 100;
  assert.deepEqual(runGraph(c).ends.agents, reactive);
});
test("competing agents respect gates and learn from actual deliveries", () => {
  const c = model();
  c.entities[0].attributes.kits = 3;
  c.rules[4].amount = 0;
  c.rules[0].goal.target = 30;
  c.rules[1].goal.target = 25;
  const r = runGraph(c);
  assert.deepEqual(
    r.frames[0].events.slice(0, 2).map((e) => e.moved),
    [3, 0],
  );
  assert.equal(r.frames[1].events[0].observed, -6);
  assert.equal(r.frames[1].events[1].observed, -4);
  assert.equal(
    r.ends.agents.reduce((n, a) => n + a.totalMoved, 0),
    3,
  );
  c.rules[0].minimum = 4;
  assert.equal(runGraph(c).frames[0].events[1].moved, 3);
});
test("decrease goals offset inflow with the correct sign", () => {
  const c = model();
  c.rules = [c.rules[4], { ...c.rules[4], kind: "decrease", goal: { target: 70, memory: 0 } }];
  const r = runGraph(c);
  assert.equal(r.frames[1].events[1].forecast, 9);
  assert.equal(r.frames[2].events[1].observed, 9);
  c.rules = [{ ...c.rules[0], goal: { target: 71, memory: 50 } }];
  assert.equal(runGraph(c).frames[0].events[0].moved, 1);
});
test("only validated goal parameters can reach the runtime", () => {
  for (const goal of [
    null,
    {},
    { memory: 101, target: 0 },
    { memory: -1, target: 1 },
    { memory: 22, target: 1.2 },
    { memory: 1, target: 10, code: "foo" },
  ]) {
    const c = model();
    c.rules[0].goal = goal;
    assert.throws(() => runGraph(c), /rule 1/);
  }
  const c = model();
  c.rules = [];
  assert.throws(() => compareGraphAgents(c), /goal/);
});
test("memory can lag when consumption comes in bursts", () => {
  const c = JSON.parse(readFileSync(new URL("../examples/bursts.json", import.meta.url)));
  const r = compareGraphAgents(c);
  assert.equal(r.reactive[0].meanGap, 3.5);
  assert.equal(r.adaptive[0].meanGap, 4.375);
});
test("feedback also controls a non-logistics attribute in a social graph", () => {
  const c = JSON.parse(readFileSync(new URL("../examples/attention.json", import.meta.url)));
  c.rules[2].goal = { target: 17, memory: 50 };
  const r = runGraph(c);
  assert.equal(r.ends.state.community.members, 17);
  assert.equal(r.ends.agents[0].totalMoved, 17);
  assert.equal(r.frames.at(-1).events[2].requested, 0);
});
