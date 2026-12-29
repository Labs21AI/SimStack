// SPDX-License-Identifier: MPL-2.0
import { economyLedger } from "./ledger.mjs";
// Classification reads completed production records only. It cannot influence settlement.
function cycleEpisodes(frames) {
  const events = [];
  let active = null,
    peak = null;
  // Q5 is the first eligible peak. Keep the entire consecutive slide.
  for (let i = 5; i < frames.length; i++) {
    const prev = frames[i - 1],
      now = frames[i];
    if (!active) {
      if (now.output >= prev.output) {
        peak = null;
        continue;
      }
      if (!peak) peak = prev;
      if (now.quarter - peak.quarter < 2 || now.output * 100 > peak.output * 95) continue;
      active = {
        peak: peak.quarter,
        level: peak.output,
        confirmed: now.quarter,
        trough: now.quarter,
        low: now.output,
        recovered: null,
      };
      events.push(active);
    }
    if (now.output < active.low) {
      active.low = now.output;
      active.trough = now.quarter;
    }
    if (prev.output >= active.level && now.output >= active.level) {
      active.recovered = now.quarter;
      active = null;
      peak = null;
    }
  }
  return events;
}
function runCycle(config) {
  return simulateCycle(config);
}
// A financing overlay can change credit limits before hiring and observe settlement.
function simulateCycle(config, network) {
  const pct = ["adjustment", "credit", "benefit", "tax", "spending"];
  const valid = (x, max) => Number.isInteger(x) && x >= 0 && x <= max;
  if (
    config?.version !== "cycle-1" ||
    typeof config.lag !== "boolean" ||
    !valid(config.quarters, 200) ||
    config.quarters < 8 ||
    !valid(config.seed, 4294967295) ||
    pct.some((k) => !valid(config[k], k === "credit" ? 200 : 100)) ||
    Object.keys(config).some((k) => !["version", "seed", "quarters", "lag", ...pct].includes(k))
  )
    throw Error("Check cycle settings and whole percentages.");
  let seed = config.seed;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  // Discard early correlated draws for nearby seeds. Only initial stocks vary.
  for (let i = 0; i < 8; i++) random();
  const price = 100,
    wage = 85,
    workforce = 400;
  const firms = Array.from({ length: 4 }, (_, i) => ({
    id: "Mill " + (i + 1),
    cash: 3400,
    stock: 25 + Math.floor(random() * 31),
    debt: 0,
    forecast: 80,
    plan: 80,
  }));
  let households = 40000,
    bank = 40000,
    government = 20000,
    dividends = 0;
  const sum = (key) => firms.reduce((a, f) => a + f[key], 0);
  const initial = households + bank + government + sum("cash");
  const frames = [];
  const balances = () => ({
    households,
    government,
    bank,
    ...Object.fromEntries(firms.map((f) => [f.id, f.cash])),
  });
  const ledger = economyLedger(
    { entities: Object.entries(balances()).map(([id, cash]) => ({ id, cash })), flows: [] },
    (id) => id,
  );
  for (let quarter = 1; quarter <= config.quarters; quarter++) {
    const pay = (from, to, id, amount) => ledger.trade(quarter, { from, to, id }, amount, amount);
    const credit = network?.open(frames.at(-1));
    // New operators acquire debt-free vacant leases only when households
    // can invest from savings and the site has a credible credit offer.
    if (network?.recovery) {
      for (const [i, f] of firms.entries()) {
        if (
          !f.closed ||
          quarter - f.closed < 2 ||
          credit[i] < 0.6 ||
          f.debt ||
          households - dividends < 6800
        )
          continue;
        ledger.invest(quarter, f.id, 3400);
        households -= 3400;
        f.cash += 3400;
        f.entered = quarter;
        f.generation = (f.generation ?? 0) + 1;
        f.plan = f.forecast = 80;
        delete f.closed;
      }
    }
    const inventory = sum("stock");
    // Plans take one quarter to implement. Credit limits follow expected receipts.
    for (const [index, f] of firms.entries()) {
      f.opening = f.stock;
      if (f.closed) {
        f.jobs = f.limit = f.draw = f.plan = f.request = 0;
        continue;
      }
      f.expected = f.forecast;
      f.request = f.plan;
      f.plan = Math.max(
        0,
        Math.min(
          100,
          Math.round(f.forecast + (config.adjustment / 100) * (f.forecast / 2 - f.stock)),
        ),
      );
      if (!config.lag) f.request = f.plan;
      f.limit = Math.floor((f.forecast * price * config.credit * (credit?.[index] ?? 1)) / 100);
      f.draw = Math.min(
        bank,
        Math.max(0, f.limit - f.debt),
        Math.max(0, f.request * wage - f.cash),
      );
      ledger.finance(quarter, f.draw, 0, { lender: "bank", borrower: f.id });
      bank -= f.draw;
      f.debt += f.draw;
      f.cash += f.draw;
      f.jobs = Math.min(f.request, Math.floor(f.cash / wage));
      pay(f.id, "households", "Pay", f.jobs * wage);
      f.cash -= f.jobs * wage;
      f.stock += f.jobs;
    }
    const output = sum("jobs"),
      payroll = output * wage;
    const taxes = Math.floor((payroll * config.tax) / 100);
    const benefits = Math.min(
      government + taxes,
      Math.floor(((workforce - output) * wage * config.benefit) / 100),
    );
    // Return excess fiscal savings to households; no deficit financing.
    const rebate = Math.min(government + taxes - benefits, Math.max(0, government - 20000));
    pay("households", "government", "Tax", taxes);
    pay("government", "households", "Benefits", benefits);
    pay("government", "households", "Rebate", rebate);
    government += taxes - benefits - rebate;
    const income = payroll - taxes + benefits + rebate + dividends;
    const savings = households - dividends;
    households += income - dividends;
    const demand = Math.floor(((income * config.spending) / 100 + savings * 0.1) / price);
    const sales = Math.min(demand, sum("stock"));
    households -= sales * price;
    dividends = 0;
    // Equal orders, redistributing unfilled orders across stocked firms.
    let left = sales;
    for (const f of firms) f.sold = 0;
    while (left) {
      const open = firms.filter((f) => f.stock);
      const portion = Math.ceil(left / open.length);
      for (const f of open) {
        const sold = Math.min(f.stock, portion, left);
        f.stock -= sold;
        f.sold += sold;
        left -= sold;
      }
    }
    for (const f of firms) {
      pay("households", f.id, "Purchase", f.sold * price);
      f.cash += f.sold * price;
      f.repaid = Math.min(f.cash, f.debt);
      ledger.finance(quarter, 0, f.repaid, { lender: "bank", borrower: f.id });
      f.cash -= f.repaid;
      bank += f.repaid;
      f.debt -= f.repaid;
      // Fixed premises cost is junior to the payroll lender. With no
      // inventory to liquidate, missed rent terminates the lease.
      if (network) {
        f.rent = f.closed ? 0 : Math.min(f.cash, network.rent);
        pay(f.id, "households", "Rent", f.rent);
        f.cash -= f.rent;
        if (!f.closed && f.rent < network.rent && f.stock === 0) f.closed = quarter;
      }
      f.dividend = Math.max(0, f.cash - 3400);
      ledger.distribution(quarter, f.id, "households", f.dividend);
      dividends += f.dividend;
      f.cash -= f.dividend;
      f.forecast = 0.65 * f.forecast + 0.35 * f.sold;
    }
    // Rent, like distributions, is available to consumers next quarter.
    if (network) dividends += sum("rent");
    households += dividends;
    if (
      households + bank + government + sum("cash") !== initial ||
      bank + sum("debt") !== 40000 ||
      inventory + output - sales !== sum("stock") ||
      Math.min(households, bank, government, ...firms.flatMap((f) => [f.cash, f.stock, f.debt])) < 0
    )
      throw Error("Settlement failed to reconcile.");
    const books = ledger.close(
      balances(),
      {},
      0,
      firms.map((f) => ({ lender: "bank", borrower: f.id, outstanding: f.debt })),
    );
    frames.push({
      quarter,
      books,
      output,
      sales,
      demand,
      inventory: sum("stock"),
      unemployed: workforce - output,
      constrained: sum("request") - output,
      households,
      bank,
      government,
      loans: sum("debt"),
      draws: sum("draw"),
      taxes,
      benefits,
      rebate,
      payroll,
      dividends: sum("dividend"),
      firms: structuredClone(firms),
      ...(network ? { finance: network.snapshot() } : {}),
    });
  }
  const episodes = cycleEpisodes(frames);
  return {
    config: structuredClone(config),
    journal: ledger.journal,
    frames,
    ends: {
      episodes,
      output: frames.at(-1).output,
      minimum: Math.min(...frames.slice(4).map((f) => f.output)),
      maximum: Math.max(...frames.slice(4).map((f) => f.output)),
    },
  };
}
export { runCycle, cycleEpisodes, simulateCycle };
