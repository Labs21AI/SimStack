// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { runAgents, comparePolicies, runWorldModel, worldModel, execute } from "./index.mjs";
import { heating } from "../examples/thermostats.mjs";
const fixture = () => JSON.parse(readFileSync(new URL("../examples/dispatch.json", import.meta.url)));
test("planning is isolated and observer mutations cannot leak", () => {
  const initial = { n: 0 };
  const result = runAgents({
    initial,
    steps: 2,
    agents: ["a", "b"].map((id) => ({
      id,
      decide({ state }) {
        return { action: ++state.n };
      },
    })),
    settle: ({ actions }) => ({ n: actions[0].action + actions[1].action }),
    onStep: (frame) => (frame.state.n = -1),
  });
  assert.equal(result.state.n, 6);
  assert.equal(initial.n, 0);
  assert.equal(result.frames[0].actions[1].action, 1);
});
test("thermostat remembers demand even after crossing start threshold", () => {
  const r = heating(3);
  assert.equal(r.frames[1].actions[0].action, true);
  assert.equal(r.state.north, 21);
});
test("priority reproduces numerical engine and adaptive conserves inventory", () => {
  const w = fixture(),
    pair = comparePolicies(w);
  assert.deepEqual(pair.fixed.history, execute(worldModel(w), { capture: true }).history);
  assert.equal(pair.fixed.ends.delivered, 560);
  assert.equal(pair.adaptive.ends.delivered, 800);
  assert.equal(pair.delta, 240);
  for (const run of [pair.fixed, pair.adaptive]) {
    run.history.forEach((s, i) => assert.equal(s.n0 + s.n1 + s.n2 + s.n3, i * 100));
    assert.deepEqual(run, runWorldModel(run.world));
  }
});
test("demand traces override rates and are validated", () => {
  const w = fixture();
  const demand = { n0: [50, 0, 0, 0, 0, 0, 0, 0] };
  assert.equal(runWorldModel(w, { demand }).ends.delivered, 50);
  for (const bad of [{ n0: [1] }, { n2: demand.n0 }, { n0: Array(8).fill(-1) }])
    assert.throws(() => runWorldModel(w, { demand: bad }));
});
test("shared capacity is reserved once", () => {
  const w = fixture();
  w.nodes.push({ ...w.nodes[0], id: "n4", label: "Second" });
  w.links.push({ ...w.links[0], from: "n4" });
  const r = runWorldModel(w);
  assert.equal(r.ends.n1, 0);
  assert.equal(r.ends.n4, 800);
});
test("memory breaks ties and rank extensions cannot exceed capacity", () => {
  const w = fixture();
  w.nodes[1].stock = 10;
  w.links[0].limit = 70;
  w.links[2].length = 0;
  const r = runWorldModel(w);
  assert.equal(r.decisions[1].actions[0].action.routes[0].to, "n2");
  assert.equal(r.memory.n0.n1 > 0, true);
  const custom = runWorldModel(w, { rank: (r) => (r.to === "n1" ? 1 : 0) });
  assert.equal(custom.decisions[0].moves[0].amount, 70);
  assert.throws(() => runWorldModel(w, { rank: () => NaN }));
});
test("CLI emits JSON, rejects invalid input and replays exports", () => {
  const cli = (args, obj) =>
    JSON.parse(
      execFileSync(process.execPath, ["core/cli.mjs", ...args], {
        input: JSON.stringify(obj),
        stdio: "pipe",
      }),
    );
  assert.deepEqual(cli(["compare", "-", "--summary"], fixture()), {
    fixed: 560,
    adaptive: 800,
    delta: 240,
  });
  assert.deepEqual(
    cli(["run", "-", "--summary"], runWorldModel(fixture())),
    runWorldModel(fixture()).ends,
  );
  assert.throws(() => cli(["validate", "-"], {}));
});
test("greedy ranking can crowd out a source with only one route", () => {
  const w = fixture();
  w.steps = 1;
  w.links[2].length = 0;
  w.links[2].stop = 0;
  w.nodes[0].rate = 60;
  w.nodes.push({ ...w.nodes[0], id: "n4", label: "Captive" });
  w.links.push({ ...w.links[0], from: "n4" });
  [w.links[0], w.links[1]] = [w.links[1], w.links[0]];
  const r = comparePolicies(w);
  assert.equal(r.fixed.ends.delivered, 120);
  assert.equal(r.adaptive.ends.delivered, 80);
});
