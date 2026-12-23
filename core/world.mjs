// SPDX-License-Identifier: MPL-2.0
import { runAgents } from "./agents.mjs";
import { worldModel } from "./numeric.mjs";

// Policies can prioritize routes. Only settlement may change balances.
function runWorldModel(
  world,
  { policy = world.policy ?? "fixed", demand = world.demand ?? {}, rank, onStep } = {},
) {
  const config = worldModel(world);
  if (!["fixed", "adaptive"].includes(policy)) throw Error("Unknown policy");
  const { nodes, links, steps } = world;
  const inputs = nodes.filter((n) => n.role === "input");
  const outputs = nodes.filter((n) => n.role === "output");
  const exits = links.filter((l) => outputs.some((n) => n.id === l.to));
  const validRate = (x) => Number.isInteger(x) && x >= 0 && x <= 1000000;
  if (!demand || typeof demand !== "object" || Array.isArray(demand))
    throw Error("Expected a demand map");
  for (const [id, row] of Object.entries(demand)) {
    if (
      !inputs.some((n) => n.id === id) ||
      !Array.isArray(row) ||
      row.length !== steps ||
      !Array.from(row).every(validRate)
    )
      throw Error("Demand needs one nonnegative integer per step for " + id);
  }
  const capacity = (link, t) => (t >= link.stop && t < link.stop + link.length ? 0 : link.limit);
  const initial = Object.fromEntries(config.states);
  const agents = inputs.map((source) => ({
    id: source.id,
    memory: {},
    decide({ id, tick, state, memory }) {
      const routes = links
        .filter((l) => l.from === id)
        .map((l) => {
          const queue = state[l.to];
          const recent = memory[l.to] ?? queue;
          const downstream = exits
            .filter((e) => e.from === l.to)
            .reduce((n, e) => n + capacity(e, tick), 0);
          const limit = capacity(l, tick);
          // Prefer capacity usable this tick, then routes with less historical congestion.
          const usable = Math.min(limit, Math.max(0, downstream - queue));
          return { to: l.to, queue, recent, downstream, limit, usable };
        });
      const updated = Object.fromEntries(routes.map((r) => [r.to, (r.recent + r.queue) / 2]));
      if (rank) {
        const scores = routes.map((r) => rank({ ...r, id, tick }));
        if (!scores.every(Number.isFinite)) throw Error("A rank function must return finite scores");
        routes.forEach((r, i) => (r.score = scores[i]));
        routes.sort((a, b) => b.score - a.score);
      } else if (policy === "adaptive") {
        routes.sort((a, b) => b.usable - a.usable || a.recent - b.recent);
      }
      const arrivals = demand[id]?.[tick - 1] ?? source.rate;
      return { memory: updated, action: { arrivals, routes } };
    },
  }));
  const history = [initial],
    decisions = [],
    path = [];
  const runtime = runAgents({
    initial,
    steps,
    agents,
    capture: false,
    settle({ tick, state, actions }) {
      const before = nodes.reduce((n, a) => n + state[a.id], 0);
      const moves = [];
      function transfer(from, to, limit) {
        const amount = Math.min(state[from], limit);
        state[from] -= amount;
        state[to] += amount;
        moves.push({ from, to, amount });
      }
      // All agents saw the same start-of-step snapshot. Competing sources
      // settle in node order, without exceeding shared downstream headroom.
      for (const { id, action } of actions) {
        state[id] += action.arrivals;
        for (const r of action.routes) {
          const limit =
            policy === "adaptive" ? Math.min(r.limit, Math.max(0, r.downstream - state[r.to])) : r.limit;
          transfer(id, r.to, limit);
        }
      }
      for (const link of exits) transfer(link.from, link.to, capacity(link, tick));
      state.delivered = outputs.reduce((n, a) => n + state[a.id], 0);
      const after = nodes.reduce((n, a) => n + state[a.id], 0);
      if (after !== before + actions.reduce((n, a) => n + a.action.arrivals, 0))
        throw Error("Resource balance mismatch");
      decisions.push({ tick, actions, moves });
      return state;
    },
    onStep(frame) {
      history.push(structuredClone(frame.state));
      onStep?.(frame);
    },
  });
  for (const { delivered } of history) path.push({ mean: delivered, low: delivered, high: delivered });
  // The static numeric equivalent is valid only for plain fixed-priority inputs.
  const replay = { ...structuredClone(world), policy, demand: structuredClone(demand) };
  return {
    config: policy === "fixed" && !rank && !Object.keys(demand).length ? config : replay,
    world: replay,
    customRank: Boolean(rank),
    path,
    ends: runtime.state,
    history,
    decisions,
    memory: runtime.memory,
  };
}
function comparePolicies(world, { demand = world.demand } = {}) {
  const fixed = runWorldModel(world, { policy: "fixed", demand });
  const adaptive = runWorldModel(world, { policy: "adaptive", demand });
  return { fixed, adaptive, delta: adaptive.ends.delivered - fixed.ends.delivered };
}
export { runWorldModel, comparePolicies };
