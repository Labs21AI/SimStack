// SPDX-License-Identifier: MPL-2.0
// Population kernel uses dense arrays and simultaneous choices instead of per-person world copies.
function validatePopulation(p) {
  const int = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  const label = (s) => typeof s === "string" && s.trim() && s.length <= 48;
  if (
    p.version !== "population-1" ||
    !label(p.name) ||
    !int(p.people, 2, 100000) ||
    !int(p.steps, 1, 100) ||
    !int(p.seed, 0, 4294967295) ||
    !int(p.budgetShare, 0, 100) ||
    !int(p.influence, 0, 60) ||
    !int(p.memory, 0, 100) ||
    !Array.isArray(p.options) ||
    !int(p.options.length, 2, 6) ||
    p.people * p.steps * p.options.length > 12000000
  )
    throw Error(
      "Check population limits: 2–100,000 people, 1–100 rounds, 2–6 choices, up to 12M evaluations.",
    );
  const names = new Set();
  for (const o of p.options) {
    if (
      !label(o.name) ||
      names.has(o.name) ||
      !int(o.minutes, 0, 1440) ||
      !int(o.price, 0, 10000) ||
      !int(o.capacity, 0, 100000)
    )
      throw Error("Use unique option names and whole, nonnegative costs, minutes and capacities.");
    names.add(o.name);
  }
}
function runPopulation(p, { inspect = 0 } = {}) {
  validatePopulation(p);
  const { people: n, steps, options } = p,
    k = options.length;
  if (!Number.isInteger(inspect) || inspect < 0 || inspect >= n) throw Error("Invalid person index");
  let seed = p.seed;
  function draw() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const peer = new Uint32Array(n),
    weight = new Float64Array(n),
    budget = new Uint8Array(n);
  const preference = new Float64Array(n * k),
    penalty = new Float64Array(n * k);
  const old = new Int8Array(n).fill(-1),
    choice = new Int8Array(n),
    order = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    peer[i] = (i + 1 + Math.floor(draw() * (n - 1))) % n;
    budget[i] = +(draw() * 100 < p.budgetShare);
    weight[i] = (budget[i] ? 8 : 1) * (0.75 + draw() * 0.5);
    for (let j = 0; j < k; j++) preference[i * k + j] = draw() * 10;
  }
  const rounds = [],
    trace = [];
  let served = 0,
    switched = 0,
    paid = 0;
  const groups = [
    { name: "Time first", requests: 0, served: 0 },
    { name: "Price first", requests: 0, served: 0 },
  ];
  for (let t = 1; t <= steps; t++) {
    const requested = options.map(() => 0),
      accepted = options.map(() => 0);
    const costs = [];
    for (let i = 0; i < n; i++) {
      order[i] = i;
      let best = Infinity;
      for (let j = 0; j < k; j++) {
        const o = options[j],
          index = i * k + j;
        const cost =
          o.minutes +
          weight[i] * o.price +
          preference[index] +
          penalty[index] -
          (old[peer[i]] === j ? p.influence : 0);
        if (i === inspect) costs.push(cost);
        if (cost < best) {
          choice[i] = j;
          best = cost;
        }
      }
      requested[choice[i]]++;
      if (t > 1 && choice[i] !== old[i]) switched++;
    }
    const sample = { tick: t, choice: choice[inspect], peerChoice: old[peer[inspect]], costs };
    // Shuffle settlement only after all choices, giving everyone the same information.
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(draw() * (i + 1));
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }
    for (const i of order) {
      const j = choice[i],
        ok = accepted[j] < options[j].capacity,
        group = groups[budget[i]];
      group.requests++;
      if (ok) {
        accepted[j]++;
        served++;
        group.served++;
        paid += options[j].price;
      }
      if (i === inspect) sample.accepted = ok;
      for (let a = 0; a < k; a++) penalty[i * k + a] *= p.memory / 100;
      if (!ok) penalty[i * k + j] += 30;
    }
    old.set(choice);
    trace.push(sample);
    rounds.push({ tick: t, requested, accepted, served });
  }
  return {
    config: structuredClone(p),
    rounds,
    groups,
    person: {
      id: inspect,
      peer: peer[inspect],
      profile: groups[budget[inspect]].name,
      weight: weight[inspect],
      trace,
    },
    ends: { served, missed: n * steps - served, serviceRate: served / (n * steps), switched, paid },
  };
}
export { runPopulation, validatePopulation };
