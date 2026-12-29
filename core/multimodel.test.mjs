// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chatTurn, runSocial, previewProposal, comparePreviews, parseProposal } from "./index.mjs";
const load = (name) =>
  JSON.parse(readFileSync(new URL("../examples/" + name + ".json", import.meta.url)));
const proposal = (model) => ({ assumptions: ["Synthetic inputs"], model });
const sample = (model) => ({ model, result: previewProposal(proposal(model)) });
test("shared social runtime conserves unique reach, replays exports and rejects invalid settings", () => {
  const config = load("reach"),
    r = runSocial(config);
  assert.equal(r.reached, 6485);
  assert.equal(r.series.length, 15);
  assert.equal(
    Object.values(r.first).reduce((a, b) => a + b, 0),
    r.ends.newReach,
  );
  assert.equal(runSocial({ ...config, channels: { X: 0 } }).reached, 100);
  assert.equal(runSocial({ ...config, start: 100 }).reached, 10000);
  assert.deepEqual(r, runSocial(r.config));
  const cli = fileURLToPath(new URL("./cli.mjs", import.meta.url));
  assert.deepEqual(
    JSON.parse(
      execFileSync(process.execPath, [cli, "run", "-", "--summary"], { input: JSON.stringify(r) }),
    ),
    r.ends,
  );
  for (const bad of [
    { channels: {} },
    { channels: { Unknown: 1 } },
    { channels: { X: -1 } },
    { channels: { X: 1.001 } },
    { days: 91 },
    { people: 1000000 },
    { start: 200 },
    { seed: -1 },
    { extra: "wrong" },
  ])
    assert.throws(() => runSocial({ ...config, ...bad }));
});
test("chat can draft all three additional model types and reports local measurements", async () => {
  for (const [name, metric, expected] of [
    ["reach", "reached", 6485],
    ["dispatch", "delivered", 800],
    ["commuters", "served", 129436],
  ]) {
    const model = load(name);
    const next = await chatTurn({}, "draft " + name, (p) => {
      assert.ok(p.includes(model.version));
      return JSON.stringify({ reply: "Ready", draft: proposal(model) });
    });
    assert.equal(previewProposal(next.draft)[metric], expected);
  }
});
test("reject unexpected nested inputs, demand traces and unsupported policy", () => {
  const world = load("dispatch"),
    pop = load("commuters");
  for (const bad of [
    { ...world, policy: "bad" },
    { ...world, demand: { n0: [10] } },
    { ...pop, people: 0 },
  ])
    assert.throws(() => parseProposal(proposal(bad)));
  world.links[0].script = "run";
  pop.options[1].script = "run";
  for (const bad of [world, pop]) assert.throws(() => parseProposal(proposal(bad)));
});
test("chat revisions retain pinned baseline and suppress incompatible comparisons", async () => {
  const model = load("reach"),
    baseline = sample(model),
    alt = structuredClone(model);
  delete alt.channels.TikTok;
  const next = await chatTurn(
    { draft: proposal(model), result: baseline.result, baseline },
    "remove TikTok",
    (p) => {
      assert.ok(p.includes('"baseline":{'));
      return JSON.stringify({ reply: "Removed", draft: proposal(alt) });
    },
  );
  assert.equal(next.result, undefined);
  assert.deepEqual(next.baseline, baseline);
  assert.deepEqual(comparePreviews(next.baseline, sample(alt)), {
    measure: "People reached",
    before: 6485,
    after: 3906,
    delta: -2579,
  });
  for (const change of [{ days: 1 }, { seed: 99 }, { people: 100 }])
    assert.equal(comparePreviews(baseline, sample({ ...alt, ...change })), null);
  assert.equal(comparePreviews(baseline, sample(load("queue"))), null);
});
