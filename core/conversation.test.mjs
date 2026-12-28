// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparePreviews, chatTurn, previewProposal, runQueue } from "./index.mjs";

const model = JSON.parse(readFileSync(new URL("../examples/queue.json", import.meta.url)));
const draft = { assumptions: ["Two counters"], model };
test("queue clears simultaneous departures before arrivals and honors stable FIFO ties", () => {
  const { jobs, ends } = runQueue({
    version: "queue-1",
    servers: 2,
    batches: [
      [5, 1, 0, 1],
      [0, 3, 0, 5],
      [5, 1, 0, 2],
    ],
  });
  assert.deepEqual(
    jobs.map((j) => j.start),
    [0, 0, 5, 5, 6],
  );
  assert.deepEqual(
    jobs.map((j) => j.finish),
    [5, 5, 10, 6, 8],
  );
  assert.equal(ends.peakWaiting, 1);
  assert.equal(ends.utilization, 0.9);
  assert.equal(ends.meanWait, 1.2);
});
test("queue replay has bounded workload and reproducible summaries", () => {
  const r = runQueue(model);
  assert.equal(r.ends.meanWait, 17);
  assert.deepEqual(previewProposal(draft), r.ends);
  assert.ok(runQueue({ ...model, servers: 3 }).ends.meanWait < 17);
  for (const bad of [
    { servers: 0 },
    { batches: [[0, 20001, 1, 1]] },
    { batches: [[0, 2, 1, -1]] },
    { code: true },
  ])
    assert.throws(() => runQueue({ ...model, ...bad }));
});
test("clarify, build, explain and revise without leaking stale results", async () => {
  let c = await chatTurn({}, "model my store", () =>
    JSON.stringify({ reply: "How many counters?" }),
  );
  assert.equal(c.draft, undefined);
  c = await chatTurn(c, "two", (p) => {
    assert.match(p, /How many counters/);
    return JSON.stringify({ reply: "Review the queue", draft });
  });
  c.result = previewProposal(c.draft);
  c = await chatTurn(c, "what was the wait?", (p) => {
    assert.match(p, /"meanWait":17/);
    return '{"reply":"17 minutes"}';
  });
  assert.equal(c.result.meanWait, 17);
  const revised = await chatTurn(c, "three instead", () =>
    JSON.stringify({ reply: "Now three", draft: { ...draft, model: { ...model, servers: 3 } } }),
  );
  assert.equal(revised.result, undefined);
  assert.equal(revised.draft.model.servers, 3);
  assert.equal(c.draft.model.servers, 2);
});
test("invalid proposals fail atomically and history stays bounded", async () => {
  let c = { draft };
  for (const bad of [
    "no",
    '{"reply":"hi","code":"run"}',
    JSON.stringify({ reply: "bad", draft: { ...draft, model: { ...model, servers: 0 } } }),
  ])
    await assert.rejects(chatTurn(c, "revise", () => bad));
  for (let i = 0; i < 10; i++) c = await chatTurn(c, String(i), () => '{"reply":"ok"}');
  assert.equal(c.history.length, 8);
  assert.equal(c.history[0].user, "2");
  assert.deepEqual(c.draft, draft);
});
test("chat graphs validate before handoff and compare matching attributes only", async () => {
  const model = JSON.parse(readFileSync(new URL("../examples/water.json", import.meta.url)));
  const reply = () => JSON.stringify({ reply: "OK", draft: { assumptions: ["toy model"], model } });
  const first = await chatTurn({}, "build a graph", (prompt) => {
    assert.match(prompt, /graph-1/);
    return reply();
  });
  const baseline = { model: first.draft.model, result: previewProposal(first.draft) };
  model.rules[0].amount = 0;
  const second = await chatTurn(first, "stop town transfers", reply);
  const current = { model: second.draft.model, result: previewProposal(second.draft) };
  assert.equal(
    comparePreviews(baseline, current).attributes.find((a) => a.measure === "town.water").delta,
    -80,
  );
  assert.equal(comparePreviews(baseline, { ...current, model: { ...model, steps: 13 } }), null);
  model.rules[0].from = "missing";
  await assert.rejects(chatTurn(second, "bad", reply));
  assert.equal(second.draft.model.rules[0].from, "lake");
});
