// SPDX-License-Identifier: MPL-2.0
import { economyLedger } from "./ledger.mjs";
// Groups aggregate leaves. They never own a second copy of the same cash.
function economyGraph(config) {
  const nodes = new Map(),
    edges = new Map();
  const amount = (n, max = 1e9) => Number.isInteger(n) && n >= 0 && n <= max;
  function check(obj, keys, map) {
    if (
      !obj ||
      typeof obj.name !== "string" ||
      !obj.name.trim() ||
      obj.name.length > 48 ||
      Object.keys(obj).some((k) => !keys.split(" ").includes(k))
    )
      throw Error("Check names and model fields.");
    if (!map) return;
    if (
      typeof obj.id !== "string" ||
      !/^[a-z][a-z0-9_]{0,31}$/.test(obj.id) ||
      Object.hasOwn(Object.prototype, obj.id) ||
      map.has(obj.id)
    )
      throw Error("Use unique lowercase IDs.");
    map.set(obj.id, obj);
  }
  check(config, "name version days entities flows credit");
  if (
    config.version !== "economy-1" ||
    !amount(config.days, 365) ||
    !config.days ||
    !Array.isArray(config.flows) ||
    !config.flows.length ||
    config.flows.length > 100
  )
    throw Error("Use economy-1 with 1–365 days and 1–100 flows.");
  function walk(list, parent, depth) {
    if (!Array.isArray(list) || !list.length || depth > 6)
      throw Error("Use nonempty groups up to six levels deep.");
    for (const n of list) {
      check(n, n?.children !== undefined ? "name id children" : "name id cash", nodes);
      if (nodes.size > 100) throw Error("At most 100 entities.");
      nodes.set(n.id, { ...n, parent });
      if (n.children !== undefined) walk(n.children, n.id, depth + 1);
      else if (!amount(n.cash))
        throw Error("Use nonnegative whole opening cash up to one billion.");
    }
  }
  walk(config.entities, null, 1);
  const leaf = (id) => nodes.has(id) && !nodes.get(id).children;
  for (const f of config.flows) {
    const source = edges.get(f?.source);
    check(
      f,
      f?.source !== undefined ? "id name from to source percent" : "id name from to daily delay",
      edges,
    );
    if (!leaf(f.from) || !leaf(f.to) || f.from === f.to)
      throw Error("Connect two distinct leaves.");
    if (f.source !== undefined) {
      if (!source || source.to !== f.from || !amount(f.percent, 100))
        throw Error("Use 0–100% of an earlier incoming payment.");
    } else if (!amount(f.daily) || !amount(f.delay === undefined ? 0 : f.delay, 365))
      throw Error("Invalid amount or delay.");
  }
  function owner(id) {
    while (nodes.get(id).parent !== null) id = nodes.get(id).parent;
    return id;
  }
  if (config.credit !== undefined) {
    const c = config.credit;
    if (
      !c ||
      Object.keys(c).some((k) => !["lender", "borrower", "limit", "flow"].includes(k)) ||
      !leaf(c.lender) ||
      !leaf(c.borrower) ||
      owner(c.borrower) === owner(c.lender) ||
      edges.get(c.flow)?.from !== c.borrower ||
      !amount(c.limit)
    )
      throw Error("Check credit limit, funding flow and distinct counterparties.");
  }
  return { nodes, edges, owner };
}
function runEconomy(config) {
  const { nodes, edges, owner } = economyGraph(config);
  const ledger = economyLedger(config, owner),
    credit = config.credit;
  let outstanding = 0,
    peak = 0;
  const cash = Object.fromEntries([...nodes.values()].map((n) => [n.id, n.cash ?? 0]));
  const opening = Object.values(cash).reduce((a, b) => a + b, 0);
  const total = {},
    frames = [];
  for (const id of edges.keys()) total[id] = { paid: 0, late: 0, pending: 0 };
  for (let day = 1; day <= config.days; day++) {
    const transfers = {};
    let draw = 0,
      repaid = 0;
    for (const f of edges.values()) {
      const row = total[f.id];
      const accrued =
        f.source === undefined ? f.daily : Math.floor((transfers[f.source].paid * f.percent) / 100);
      const due = day > (f.delay ?? 0) ? accrued : 0;
      row.pending += accrued - due;
      if (credit?.flow === f.id) {
        draw = Math.min(
          credit.limit - outstanding,
          cash[credit.lender],
          Math.max(0, row.late + due - cash[f.from]),
        );
        cash[credit.lender] -= draw;
        cash[f.from] += draw;
        outstanding += draw;
        peak = Math.max(peak, outstanding);
        ledger.finance(day, draw, 0);
      }
      const paid = Math.min(cash[f.from], row.late + due);
      ledger.trade(day, f, accrued, paid);
      cash[f.from] -= paid;
      cash[f.to] += paid;
      row.late += due - paid;
      row.paid += paid;
      transfers[f.id] = {
        accrued,
        due,
        paid,
        late: row.late,
        pending: row.pending,
        cumulative: row.paid,
      };
    }
    if (credit) {
      repaid = Math.min(outstanding, cash[credit.borrower]);
      cash[credit.borrower] -= repaid;
      cash[credit.lender] += repaid;
      outstanding -= repaid;
      ledger.finance(day, 0, repaid);
    }
    const balances = { ...cash };
    for (const n of [...nodes.values()].reverse())
      if (n.parent) balances[n.parent] += balances[n.id];
    if (config.entities.reduce((sum, n) => sum + balances[n.id], 0) !== opening)
      throw Error("Cash failed to reconcile.");
    const books = ledger.close(balances, total, outstanding);
    frames.push({ day, balances, transfers, books, credit: { draw, repaid, outstanding, peak } });
  }
  return {
    config: structuredClone(config),
    frames,
    journal: ledger.journal,
    ends: {
      books: frames.at(-1).books,
      credit: { outstanding, peak },
      cash: opening,
      balances: frames.at(-1).balances,
      flows: total,
    },
  };
}
export { economyGraph, runEconomy };
