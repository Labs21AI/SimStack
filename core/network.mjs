// SPDX-License-Identifier: MPL-2.0
import { allocateTiers, shareCapacity } from "./capacity.mjs";
import { simulateCycle } from "./cycle.mjs";

// Mortgage exposures are a separate normalized risk book. Each bank underwrites
// 100 properties. Only lending capacity crosses into the payroll cash ledger.
// Finite synthetic protection pool. Keep loss allocation in 1/10000 units.
// The dealer finances the junior piece with short-term collateralized debt.
function createMortgagePool() {
  const balances = [80000, 120000, 1200000];
  let cash = 1,
    debt = 6;
  return function settle(banks) {
    const requests = banks.map((b) => Math.floor(b.loss * 5000));
    const requested = requests.reduce((a, b) => a + b, 0);
    const losses = allocateTiers(balances, requested, [0, 1, 2]);
    const covered = losses.reduce((a, b) => a + b, 0);
    const credits = shareCapacity(requests, covered);
    banks.forEach((b, i) => {
      b.grossLoss = b.loss;
      b.loss -= credits[i] / 10000;
      b.buffer += credits[i] / 10000;
    });
    losses.forEach((v, i) => (balances[i] -= v));
    const [junior, mezzanine, senior] = balances.map((v) => v / 10000);
    const haircut = Math.min(0.8, 0.25 + covered / 100000);
    const call = Math.max(0, debt - junior * (1 - haircut));
    const paid = Math.min(call, cash);
    cash -= paid;
    debt -= paid;
    const shortfall = call - paid;
    // Unmet collateral demands impair wholesale refinancing until cured.
    return {
      junior,
      mezzanine,
      senior,
      losses: losses.map((v) => v / 10000),
      covered: covered / 10000,
      cash,
      debt,
      haircut,
      call,
      paid,
      shortfall,
      rollover: 1 - shortfall / 6,
    };
  };
}
function runNetwork(config) {
  const {
    rent,
    liquidation,
    quarters,
    seed,
    capital,
    ltv,
    momentum,
    exposure,
    backstop,
    policy,
    feedback,
    spending,
  } = config;
  if (Object.hasOwn(config, "securitize") && typeof config.securitize !== "boolean")
    throw Error("Check pool setting");
  const settle = config.securitize ? createMortgagePool() : null;
  const recovery = config.recovery ?? false;
  if (Object.hasOwn(config, "recovery") && typeof config.recovery !== "boolean")
    throw Error("Check recovery setting");
  const ranges = {
    rent: [0, 1500],
    liquidation: [0, 100],
    quarters: [12, 160],
    seed: [0, 4294967295],
    capital: [3, 25],
    ltv: [50, 100],
    momentum: [0, 120],
    exposure: [0, 20],
    backstop: [0, 100],
    spending: [50, 100],
  };
  if (
    config.version !== "network-1" ||
    Object.keys(config).some(
      (k) =>
        !Object.hasOwn(ranges, k) &&
        !["version", "policy", "feedback", "recovery", "securitize"].includes(k),
    ) ||
    typeof policy !== "boolean" ||
    typeof feedback !== "boolean" ||
    Object.entries(ranges).some(
      ([k, [lo, hi]]) => !Number.isInteger(config[k]) || config[k] < lo || config[k] > hi,
    )
  )
    throw Error("Check network inputs and policy settings.");
  let s = seed;
  const random = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 8; i++) random();
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const sum = (key) => banks.reduce((a, b) => a + b[key], 0);
  const banks = Array.from({ length: 4 }, (_, id) => ({
    id,
    buffer: capital,
    failed: false,
    claims: exposure,
    owed: exposure,
    loans: Array.from({ length: 100 }, () => ({
      principal: 60 + random() * 18,
      fragility: random(),
      age: Math.floor(random() * 20),
    })),
  }));
  let price = 90,
    trend = 0,
    forced = 0,
    rate = 3,
    frame;
  // A separately capitalized bridge facility can take over failed payroll
  // lines after two settlement periods. The old mortgage estates stay frozen.
  let bridgeCapital = 4 * capital;
  const age = [0, 0, 0, 0],
    bridges = [false, false, false, false];
  function open(previous) {
    const jobs = (previous?.output ?? 360) / 400;
    const income = 0.65 + 0.35 * jobs;
    const access = banks.reduce((a, b) => a + (b.offer ?? 1), 0) / 4;
    // Adaptive policy leans against high collateral valuations and weak employment.
    if (policy)
      rate = 0.65 * rate + 0.35 * clamp(3 + 0.1 * (price - 105) + 6 * (jobs - 0.9), 0.5, 8);
    const affordable = 110 * income * (8 / (5 + rate)) * (0.55 + 0.45 * access);
    const change = clamp(
      (0.22 * (affordable - price)) / price +
        (momentum / 100) * trend -
        (liquidation / 100) * forced,
      -0.2,
      0.2,
    );
    price = clamp(price * (1 + change), 10, 350);
    trend = change;
    for (const b of banks) {
      b.relief = 0;
      b.opening = b.buffer;
      b.margin = 0;
      b.loss = 0;
      b.defaults = 0;
      b.peerLoss = 0;
      b.newCredit = 0;
      if (b.failed) continue;
      for (const loan of b.loans) {
        loan.age++;
        const underwater = loan.principal / price - 1;
        const burden = ((rate + 3) * loan.principal) / 100 / income;
        const risk =
          loan.fragility +
          0.45 * underwater +
          0.08 * (burden - 6) +
          0.9 * (1 - jobs) +
          0.06 * (1.5 - b.id);
        if (underwater > 0 && risk > 1.08) {
          b.defaults++;
          b.loss += Math.max(0, loan.principal - price * 0.78) / 100;
          loan.principal = 0;
          loan.age = 0;
        } else if (loan.age >= 20) {
          loan.principal = 0;
          loan.age = 0;
        } else if (loan.principal > 0) loan.principal *= 0.995;
        if (!loan.principal && (b.offer ?? 1) > 0.5) {
          loan.principal =
            price * clamp((ltv + 3 * (1.5 - b.id) - loan.fragility * 3) / 100, 0.4, 1);
          b.newCredit += loan.principal / 100;
        }
      }
      b.margin = Math.min(0.12, capital - b.buffer);
      b.buffer += b.margin - b.loss;
    }
    const pool = settle?.(banks);
    forced = sum("defaults") / 400;
    // All newly insolvent banks in a wave are resolved simultaneously.
    // Junior claims absorb deficits up to face value. Residual losses
    // belong to the external funding sector. Failed portfolios freeze.
    const cascade = [];
    for (let wave = 0; wave < 4; wave++) {
      const failed = banks.filter((b) => !b.failed && b.buffer <= 0);
      if (!failed.length) break;
      const hits = failed.map((b) => ({
        bank: b.id,
        wave,
        creditor: (b.id + 1) % 4,
        hit: Math.min(b.owed, Math.max(0, -b.buffer)),
      }));
      for (const event of hits) {
        const b = banks[event.bank],
          peer = banks[event.creditor];
        b.failed = true;
        b.owed -= event.hit;
        b.relief = event.hit;
        b.buffer += event.hit;
        peer.claims -= event.hit;
        peer.buffer -= event.hit;
        peer.peerLoss += event.hit;
        cascade.push(event);
      }
    }
    for (const b of banks) {
      const residual = b.opening + b.margin - b.loss - b.peerLoss + b.relief - b.buffer;
      if (Math.abs(residual) > 1e-8 || b.claims !== banks[(b.id + 3) % 4].owed)
        throw Error("Bank exposures failed reconciliation.");
    }
    for (const b of banks) {
      const solvency = clamp(b.buffer / capital);
      b.funding = b.failed ? 0 : clamp(solvency * 1.8 - 0.65) * (pool?.rollover ?? 1);
      b.offer = b.failed
        ? 0
        : Math.min(1, solvency * 1.5, b.funding + ((1 - b.funding) * backstop) / 100);
    }
    let offers = banks.map((b) => b.offer);
    let resolution = {};
    if (recovery) {
      const opened = [];
      for (const b of banks) {
        if (!b.failed || bridges[b.id] || ++age[b.id] <= 2) continue;
        if (bridgeCapital >= capital) {
          bridgeCapital -= capital;
          bridges[b.id] = true;
          opened.push(b.id);
        }
      }
      // Share spare underwriting capacity across constrained payroll lines.
      const supply = offers.map((offer, i) => (bridges[i] ? 1 : offer));
      const spare = supply.reduce((a, v) => a + Math.floor(1500 * Math.max(0, v - 0.8)), 0);
      const diverted = shareCapacity(
        supply.map((v) => Math.floor((1 - v) * 1000)),
        spare,
      );
      offers = supply.map((v, i) => v + diverted[i] / 1000);
      resolution = { bridgeCapital, bridges: bridges.slice(), opened, diverted, offers };
    }
    frame = {
      ...resolution,
      ...(pool ? { pool, grossLoss: sum("grossLoss") } : {}),
      price,
      rate,
      affordable,
      defaults: sum("defaults"),
      loss: sum("loss"),
      failures: banks.filter((b) => b.failed).length,
      peerLoss: sum("peerLoss"),
      capacity: sum("offer") / 4,
      originations: sum("newCredit"),
      cascade,
      banks: banks.map(({ loans, ...b }) => ({
        ...b,
        principal: loans.reduce((a, l) => a + l.principal, 0) / 100,
      })),
    };
    return offers.map((v) => (feedback ? v : 1));
  }
  const run = simulateCycle(
    {
      version: "cycle-1",
      seed,
      quarters,
      adjustment: 70,
      credit: 100,
      benefit: 50,
      tax: 15,
      spending,
      lag: true,
    },
    { open, rent, recovery, snapshot: () => frame },
  );
  run.config = structuredClone(config);
  const last = run.frames.at(-1).finance;
  run.ends.finance = {
    closures: run.frames.at(-1).firms.filter((f) => f.closed).length,
    failures: last.failures,
    defaults: run.frames.reduce((a, f) => a + f.finance.defaults, 0),
    capacity: last.capacity,
    price: last.price,
  };
  if (last.pool) run.ends.finance.pool = last.pool;
  return run;
}
export { runNetwork };
