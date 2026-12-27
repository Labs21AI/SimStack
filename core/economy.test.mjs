// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runEconomy } from "./index.mjs";
const example = () =>
  JSON.parse(readFileSync(new URL("../examples/economy.json", import.meta.url)));
test("a change inside a supplier reaches retailers without double counting cash", () => {
  const c = example(),
    r = runEconomy(c);
  assert.deepEqual(r, runEconomy(example()));
  for (const { balances: b } of r.frames) {
    assert.equal(b.supplier, b.sales + b.treasury + b.payroll);
    assert.equal(b.supplier + b.buyer + b.workers + b.shop + b.lender, 44000);
  }
  const f = r.frames[13];
  assert.equal(f.transfers.wages.late, 7200);
  assert.equal(f.transfers.invoice.pending, 14000);
  assert.equal(f.balances.shop, 3000);
  assert.equal(r.ends.flows.spend.paid, 15000);
  c.flows[0].delay = 0;
  assert.equal(runEconomy(c).frames[13].balances.shop, 8400);
  assert.equal(r.config.flows[0].delay, 14);
});
test("arbitrary nested groups roll up once", () => {
  const c = example();
  c.entities = [{ id: "all", name: "All entities", children: c.entities }];
  assert.equal(runEconomy(c).ends.balances.all, 44000);
});
test("reject ambiguous or invalid graph definitions", () => {
  for (const change of [
    (c) => c.entities.push(c.entities[0]),
    (c) => (c.entities[1].cash = 2),
    (c) => (c.flows[0].to = "supplier"),
    (c) => c.flows.reverse(),
    (c) => (c.flows[0].delay = -1),
    (c) => (c.days = 500),
  ]) {
    const c = example();
    change(c);
    assert.throws(() => runEconomy(c));
  }
});
