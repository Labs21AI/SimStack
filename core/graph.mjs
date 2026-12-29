// SPDX-License-Identifier: MPL-2.0
import { runAgents } from "./agents.mjs";

function validateGraph(c, extended = false) {
  const name = (x) =>
    typeof x === "string" &&
    /^[a-zA-Z][a-zA-Z0-9_]{0,31}$/.test(x) &&
    !Object.hasOwn(Object.prototype, x);
  const whole = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  const record = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  const keys = (v, allowed) => record(v) && Object.keys(v).every((k) => allowed.includes(k));
  if (
    !keys(c, ["version", "steps", "entities", "rules"]) ||
    c.version !== "graph-1" ||
    !whole(c.steps, 365) ||
    !c.steps ||
    !Array.isArray(c.entities) ||
    !c.entities.length ||
    c.entities.length > (extended ? 128 : 32) ||
    !Array.isArray(c.rules) ||
    c.rules.length > (extended ? 256 : 96)
  )
    throw Error(extended ? "Expected a graph with 1–128 entities, up to 256 rules and 1–365 steps." : "Expected graph-1 with 1–32 entities, 0–96 rules and 1–365 steps.");
  const ids = new Map();
  for (const e of c.entities) {
    if (
      !keys(e, ["id", "name", "x", "y", "attributes"]) ||
      !name(e.id) ||
      ids.has(e.id) ||
      typeof e.name !== "string" ||
      !e.name.trim() ||
      e.name.length > 48 ||
      !whole(e.x, 100) ||
      !whole(e.y, 100) ||
      !record(e.attributes) ||
      !Object.keys(e.attributes).length ||
      Object.keys(e.attributes).length > 8 ||
      !Object.entries(e.attributes).every(([k, v]) => name(k) && whole(v, 1e7))
    )
      throw Error(
        "Check entity IDs, names, positions and up to eight nonnegative integer attributes.",
      );
    ids.set(e.id, e.attributes);
  }
  const has = (id, k) => ids.has(id) && name(k) && Object.hasOwn(ids.get(id), k);
  for (const [i, r] of c.rules.entries()) {
    if (
      !keys(r, ["from", "to", "kind", "attribute", "amount", "watch", "minimum", "goal"]) ||
      (Object.hasOwn(r, "goal") &&
        (!keys(r.goal, ["target", "memory"]) ||
          !whole(r.goal.target, 1e7) ||
          !whole(r.goal.memory, 100))) ||
      !["transfer", "increase", "decrease"].includes(r.kind) ||
      !has(r.from, r.watch) ||
      !has(r.to, r.attribute) ||
      !whole(r.amount, 100000) ||
      !whole(r.minimum, 1e9) ||
      (r.kind === "transfer" && (r.from === r.to || !has(r.from, r.attribute)))
    )
      throw Error("Check rule " + (i + 1) + " and its attribute references.");
  }
  return true;
}

// A controller sees the opening balance and its own last settled action.
// Estimate everything else affecting the balance, including other agents.
function graphController(rule, index, frames, mode, prior) {
  const sign = rule.kind === "decrease" ? -1 : 1;
  return {
    id: "goal" + index,
    memory: prior ? { opening: prior.opening, forecast: prior.forecast } : null,
    decide({ state, memory }) {
      const opening = state[rule.to][rule.attribute];
      const observed = memory
        ? opening - memory.opening - sign * (frames.at(-1)?.events[index] ?? prior).moved
        : null;
      const weight = rule.goal.memory / 100;
      const forecast =
        observed === null || mode === "reactive"
          ? 0
          : weight * memory.forecast + (1 - weight) * observed;
      const desired = sign * (rule.goal.target - opening - forecast);
      const requested =
        mode === "fixed" ? rule.amount : Math.max(0, Math.min(rule.amount, Math.round(desired)));
      return {
        action: { index, opening, observed, forecast, requested },
        memory: { opening, forecast },
      };
    },
  };
}

function runGraph(config) {
  return simulateGraph(config, "adaptive");
}
// Only the suffix is executed when resuming an internally generated frame.
// The frame carries settled amounts as well as each agent's forecast.
function simulateGraph(config, mode, checkpoint, extended = false) {
  validateGraph(config, extended);
  const initial = Object.fromEntries(config.entities.map((e) => [e.id, e.attributes]));
  const frames = [];
  const goals = config.rules.flatMap((r, i) => (r.goal ? [i] : []));
  const { state } = runAgents({
    initial: checkpoint?.state ?? initial,
    steps: config.steps - (checkpoint?.tick ?? 0),
    capture: false,
    agents: [
      {
        id: "rules",
        decide: ({ state }) => ({
          action: config.rules.map((r) => state[r.from][r.watch] >= r.minimum),
        }),
      },
      ...goals.map((i) => graphController(config.rules[i], i, frames, mode, checkpoint?.events[i])),
    ],
    settle({ state, actions, tick }) {
      // Reserve debits against opening quantities. No credit can be reused this step.
      const plans = new Map(actions.slice(1).map(({ action }) => [action.index, action]));
      const remaining = structuredClone(state);
      const events = config.rules.map((r, i) => {
        const active = actions[0].action[i];
        const plan = plans.get(i);
        const requested = plan?.requested ?? r.amount;
        const debit = r.kind === "transfer" ? r.from : r.to;
        const k = r.attribute;
        const moved = !active
          ? 0
          : r.kind === "increase"
            ? requested
            : Math.min(remaining[debit][k], requested);
        if (r.kind !== "increase") {
          remaining[debit][k] -= moved;
          state[debit][k] -= moved;
        }
        if (r.kind !== "decrease") state[r.to][k] += moved;
        return plan ? { active, moved, ...plan } : { active, moved };
      });
      for (const i of goals) {
        const r = config.rules[i];
        events[i].gap = Math.abs(state[r.to][r.attribute] - r.goal.target);
      }
      frames.push({ tick: tick + (checkpoint?.tick ?? 0), state, events });
      return state;
    },
  });
  return {
    config: structuredClone(config),
    frames,
    ends: {
      state,
      ...(goals.length
        ? {
            agents: goals.map((index) => {
              const r = config.rules[index];
              return {
                index,
                entity: r.to,
                attribute: r.attribute,
                target: r.goal.target,
                totalMoved: frames.reduce((sum, f) => sum + f.events[index].moved, 0),
                meanGap: frames.reduce((sum, f) => sum + f.events[index].gap, 0) / frames.length,
              };
            }),
          }
        : {}),
      limited: frames.reduce(
        (a, f) =>
          a +
          f.events.filter((v, i) => v.active && v.moved < (v.requested ?? config.rules[i].amount))
            .length,
        0,
      ),
    },
  };
}
// Rerun the same model with two controls. Report each goal in its own units.
function compareGraphAgents(config) {
  validateGraph(config);
  if (!config.rules.some((r) => r.goal)) throw Error("Add a goal to at least one rule.");
  const run = (mode) => simulateGraph(config, mode).ends.agents;
  return { fixed: run("fixed"), reactive: run("reactive"), adaptive: run("adaptive") };
}
export { simulateGraph, validateGraph, runGraph, compareGraphAgents };
