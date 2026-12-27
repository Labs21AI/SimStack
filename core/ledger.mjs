// SPDX-License-Identifier: MPL-2.0
// Consolidate departments at their top-level owner. Each row is a debit/credit pair.
function economyLedger(config, owner) {
  const books = {},
    journal = [];
  for (const n of config.entities)
    books[n.id] = {
      cash: 0,
      receivable: 0,
      loans: 0,
      payable: 0,
      debt: 0,
      capital: 0,
      income: 0,
      expense: 0,
    };
  function post(day, entity, event, debit, credit, amount) {
    if (!amount) return;
    const b = books[entity];
    if (
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      !Object.hasOwn(b, debit) ||
      !Object.hasOwn(b, credit)
    )
      throw Error("Invalid ledger posting.");
    const sign = (k) => (["cash", "loans", "receivable", "expense"].includes(k) ? 1 : -1);
    b[debit] += sign(debit) * amount;
    b[credit] -= sign(credit) * amount;
    journal.push({ day, entity, event, debit, credit, amount });
  }
  function open(list) {
    for (const n of list)
      if (n.children) open(n.children);
      else post(0, owner(n.id), "Opening", "cash", "capital", n.cash);
  }
  open(config.entities);
  function trade(day, f, accrued, paid) {
    const buyer = owner(f.from),
      seller = owner(f.to);
    if (buyer === seller) return;
    post(day, buyer, f.id, "expense", "payable", accrued);
    post(day, seller, f.id, "receivable", "income", accrued);
    post(day, buyer, f.id, "payable", "cash", paid);
    post(day, seller, f.id, "cash", "receivable", paid);
  }
  function finance(day, draw, repaid) {
    const lender = owner(config.credit.lender),
      borrower = owner(config.credit.borrower);
    post(day, lender, "Draw", "loans", "cash", draw);
    post(day, borrower, "Draw", "cash", "debt", draw);
    post(day, borrower, "Repayment", "debt", "cash", repaid);
    post(day, lender, "Repayment", "cash", "loans", repaid);
  }
  function close(balances, flows, outstanding) {
    const snapshot = {};
    const expected = Object.fromEntries(
      config.entities.map((n) => [n.id, { receivable: 0, payable: 0 }]),
    );
    for (const f of config.flows) {
      const a = owner(f.from),
        b = owner(f.to);
      if (a === b) continue;
      const amount = flows[f.id].late + flows[f.id].pending;
      expected[a].payable += amount;
      expected[b].receivable += amount;
    }
    for (const [id, b] of Object.entries(books)) {
      const equity = b.capital + b.income - b.expense;
      const assets = b.cash + b.receivable + b.loans;
      const liabilities = b.payable + b.debt;
      if (
        Object.values(b).some((x) => x < 0 || !Number.isSafeInteger(x)) ||
        assets !== liabilities + equity ||
        b.cash !== balances[id] ||
        b.receivable !== expected[id].receivable ||
        b.payable !== expected[id].payable ||
        b.debt !== (config.credit && id === owner(config.credit.borrower) ? outstanding : 0) ||
        b.loans !== (config.credit && id === owner(config.credit.lender) ? outstanding : 0)
      )
        throw Error("Books failed to reconcile for " + id);
      snapshot[id] = { ...b, equity, assets, liabilities };
    }
    return snapshot;
  }
  return { journal, trade, finance, close };
}
export { economyLedger };
