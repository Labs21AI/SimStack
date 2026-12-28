// SPDX-License-Identifier: MPL-2.0
// Largest remainder allocation. Ties follow input order, quantities stay integral.
function shareCapacity(requests, available) {
  const valid = (x) => Number.isInteger(x) && x >= 0 && x <= 1e7;
  if (
    !Array.isArray(requests) ||
    requests.length > 1000 ||
    !valid(available) ||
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
        Object.keys(s).length === 4 &&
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
  const nodes = sites.map((s) => ({ ...s, queue: 0, offline: 0, used: 0 }));
  const frames = [],
    ends = { arrivals: 0, completed: 0, outsourced: 0, outages: 0, waiting: 0, peak: 0 };
  for (let tick = 1; tick <= ticks; tick++) {
    for (const n of nodes) {
      n.queue += n.arrivals;
      ends.arrivals += n.arrivals;
      n.local = n.offline ? 0 : Math.min(n.capacity, n.queue, n.endurance - n.used);
      n.used += n.local;
      n.queue -= n.local;
    }
    const grants = shareCapacity(
      nodes.map((n) => n.queue),
      reserve,
    );
    let completed = 0,
      waiting = 0;
    for (const [i, n] of nodes.entries()) {
      n.backup = grants[i];
      n.queue -= n.backup;
      waiting += n.queue;
      ends.outsourced += n.backup;
      completed += n.local + n.backup;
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
    if (ends.completed + waiting !== ends.arrivals) throw Error("Unbalanced queue");
    frames.push({ tick, completed, waiting, sites: structuredClone(nodes) });
  }
  return { config: structuredClone(config), frames, ends };
}
export { shareCapacity, runCapacity };
