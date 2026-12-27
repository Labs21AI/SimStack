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
  delete c.credit;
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

test("external accruals survive internal routing and reconcile every day", () => {
  const r = runEconomy(example());
  assert.equal(r.ends.books.supplier.income, 30000);
  assert.equal(r.ends.books.supplier.expense, 24000);
  assert.equal(r.ends.books.supplier.receivable, 14000);
  assert.equal(r.ends.books.supplier.payable, 4000);
  assert.ok(!r.journal.some((j) => ["fund", "sweep"].includes(j.event)));
  for (const { books } of r.frames) {
    const sum = (key) => Object.values(books).reduce((n, b) => n + b[key], 0);
    assert.equal(sum("receivable"), sum("payable"));
    assert.equal(sum("equity"), 44000);
    for (const b of Object.values(books)) assert.equal(b.assets, b.liabilities + b.equity);
  }
});
test("credit protects payroll and creates a matching loan", () => {
  const c = example();
  c.credit.limit = 7200;
  const r = runEconomy(c);
  assert.equal(r.frames[13].balances.shop, 8400);
  assert.equal(r.ends.flows.spend.paid, 18000);
  assert.equal(r.ends.books.supplier.debt, 4000);
  assert.equal(r.ends.books.lender.loans, 4000);
  assert.equal(r.ends.credit.peak, 7200);
  assert.ok(r.frames.every((f) => f.transfers.wages.late === 0));
  const audit = {};
  for (const { entity, debit, credit, amount } of r.journal) {
    const a = (audit[entity] ??= {});
    a[debit] = (a[debit] ?? 0) + amount;
    a[credit] = (a[credit] ?? 0) - amount;
  }
  for (const [id, book] of Object.entries(r.ends.books)) {
    for (const k of [
      "cash",
      "expense",
      "receivable",
      "loans",
      "income",
      "capital",
      "payable",
      "debt",
    ]) {
      const sign = ["cash", "expense", "receivable", "loans"].includes(k) ? 1 : -1;
      assert.equal(audit[id][k] ?? 0, sign * book[k] || 0);
    }
  }
});
test("lending cannot exceed the lender's cash or the contract limit", () => {
  const c = example();
  c.credit.limit = 3500;
  assert.equal(runEconomy(c).ends.books.supplier.payable, 500);
  c.entities.at(-1).cash = 700;
  assert.equal(runEconomy(c).ends.credit.peak, 700);
  c.credit.lender = "payroll";
  assert.throws(() => runEconomy(c));
  c.credit.lender = "lender";
  c.credit.flow = "wages";
  assert.throws(() => runEconomy(c));
});
