// SPDX-License-Identifier: MPL-2.0
// Largest remainder allocation. Ties follow input order, quantities stay integral.
function shareCapacity(requests, available) {
  const valid = (x) => Number.isInteger(x) && x >= 0 && x <= 120000000;
  if (
    !Array.isArray(requests) ||
    requests.length > 1000 ||
    !valid(available) ||
    available > 10000000 ||
    !Array.from(requests).every(valid)
  )
    throw Error("Invalid capacity");
  const total = requests.reduce((a, b) => a + b, 0);
  if (available >= total) return requests.slice();
  const result = requests.map((n) => Math.floor((n * available) / total));
  let left = available - result.reduce((a, b) => a + b, 0);
  const order = requests
    .map((n, i) => ({ i, remainder: (n * available) % total }))
    .sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < left; i++) result[order[i].i]++;
  return result;
}
// Lower ranks go first. Equal ranks share the remaining units proportionally.
function allocateTiers(requests, available, ranks) {
  if (
    !Array.isArray(ranks) ||
    ranks.length !== requests.length ||
    !Array.from(ranks).every((x) => Number.isInteger(x) && x >= 0 && x <= 99)
  )
    throw Error("Invalid priority");
  const proportional = shareCapacity(requests, available);
  if (new Set(ranks).size <= 1) return proportional;
  const grants = requests.map(() => 0);
  for (const rank of [...new Set(ranks)].sort((a, b) => a - b)) {
    if (!available) break;
    const indexes = ranks.flatMap((v, i) => (v === rank ? [i] : []));
    const amounts = shareCapacity(
      indexes.map((i) => requests[i]),
      available,
    );
    indexes.forEach((i, j) => {
      grants[i] = amounts[j];
      available -= amounts[j];
    });
  }
  return grants;
}
function runCapacity(config) {
  const { ticks, reserve, repair, sites } = config;
  const valid = (x, low, high) => Number.isInteger(x) && x >= low && x <= high;
  if (
    config.version !== "capacity-1" ||
    Object.keys(config).length !== 5 ||
    !valid(ticks, 1, 365) ||
    !valid(reserve, 0, 100000) ||
    !valid(repair, 1, 60) ||
    !Array.isArray(sites) ||
    !valid(sites.length, 1, 32) ||
    !Array.from(sites).every(
      (s) =>
        s &&
        Object.keys(s).every((k) =>
          ["name", "capacity", "arrivals", "endurance", "priority", "next"].includes(k),
        ) &&
        (!Object.hasOwn(s, "next") || valid(s.next, 0, sites.length - 1)) &&
        (!Object.hasOwn(s, "priority") || valid(s.priority, 0, 99)) &&
        typeof s.name === "string" &&
        s.name.trim() &&
        s.name.length <= 50 &&
        valid(s.capacity, 1, 10000) &&
        valid(s.arrivals, 0, 10000) &&
        valid(s.endurance, 1, 1000000),
    ) ||
    new Set(sites.map((s) => s.name)).size !== sites.length
  )
    throw Error("Check capacity inputs and unique site names.");
  for (let i = 0; i < sites.length; i++) {
    const seen = new Set();
    for (let j = i; j !== undefined; j = sites[j].next) {
      if (seen.has(j))
        throw Error("Choose routes that end at a destination. Loops are unsupported.");
      seen.add(j);
    }
  }
  const nodes = sites.map((s) => ({ ...s, incoming: 0, queue: 0, offline: 0, used: 0 }));
  const frames = [],
    ends = {
      transit: 0,
      arrivals: 0,
      completed: 0,
      outsourced: 0,
      outages: 0,
      waiting: 0,
      peak: 0,
    };
  for (let tick = 1; tick <= ticks; tick++) {
    for (const n of nodes) {
      n.queue += n.arrivals + n.incoming;
      n.incoming = 0;
      ends.arrivals += n.arrivals;
      n.local = n.offline ? 0 : Math.min(n.capacity, n.queue, n.endurance - n.used);
      n.used += n.local;
      n.queue -= n.local;
    }
    const grants = allocateTiers(
      nodes.map((n) => n.queue),
      reserve,
      nodes.map((n) => n.priority ?? 0),
    );
    let completed = 0,
      waiting = 0;
    for (const [i, n] of nodes.entries()) {
      n.backup = grants[i];
      n.queue -= n.backup;
      waiting += n.queue;
      ends.outsourced += n.backup;
      if (n.next === undefined) completed += n.local + n.backup;
      else nodes[n.next].incoming += n.local + n.backup;
      n.down = !!n.offline;
      if (n.offline) {
        if (!--n.offline) n.used = 0;
      } else if (n.used === n.endurance) {
        n.offline = repair;
        ends.outages++;
      }
    }
    ends.completed += completed;
    ends.waiting = waiting;
    ends.peak = Math.max(ends.peak, waiting);
    ends.transit = nodes.reduce((a, n) => a + n.incoming, 0);
    if (ends.completed + ends.transit + waiting !== ends.arrivals) throw Error("Unbalanced queue");
    frames.push({ tick, transit: ends.transit, completed, waiting, sites: structuredClone(nodes) });
  }
  return { config: structuredClone(config), frames, ends };
}
// One change per replay. Negative effects are possible when maintenance shifts.
function compareCapacity(config, increment = 10) {
  if (!Number.isInteger(increment) || increment < 1 || increment > 10000)
    throw Error("Invalid increment");
  const baseline = runCapacity(config).ends.completed;
  return config.sites
    .flatMap((s, i) => {
      if (s.capacity + increment > 10000) return [];
      const changed = structuredClone(config);
      changed.sites[i].capacity += increment;
      const completed = runCapacity(changed).ends.completed;
      return [{ name: s.name, increment, completed, gain: completed - baseline }];
    })
    .sort((a, b) => b.gain - a.gain);
}
export { compareCapacity, allocateTiers, shareCapacity, runCapacity };
