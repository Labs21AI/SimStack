// SPDX-License-Identifier: MPL-2.0
import { runAgents } from "./agents.mjs";

const referencePlans = ["last", "seasonal", "trend", "buffer"];
function capacityLoss(plan, observed, penalty) {
  return Math.max(plan - observed, 0) + penalty * Math.max(observed - plan, 0);
}
// Index t is the target month. The newest available observation is t-4.
function trendPlan(values, t) {
  const sum = (i) => values[i] + values[i - 1] + values[i - 2];
  return values[t - 12] * Math.max(0.5, Math.min(2, sum(t - 4) / sum(t - 16)));
}
function capacityMenu(history, penalty) {
  const t = history.length + 3;
  const trend = trendPlan(history, t);
  const scenarios = [];
  for (let i = t - 63; i <= t - 4; i++)
    scenarios.push(trend * (history[i] / trendPlan(history, i)));
  // Minimize empirical loss. A piecewise linear minimum occurs at a scenario.
  const score = (x) => scenarios.reduce((s, y) => s + capacityLoss(x, y, penalty), 0);
  let simulation = Infinity,
    best = Infinity;
  for (const x of scenarios) {
    const s = score(x);
    if (s < best || (s === best && x < simulation)) {
      best = s;
      simulation = x;
    }
  }
  return {
    last: history.at(-1),
    seasonal: history[t - 12],
    trend,
    buffer: trend * 1.05,
    simulation,
  };
}
function validateReplay(spec) {
  const { version, values, start, split, penalty } = spec;
  if (
    version !== "replay-1" ||
    !Array.isArray(values) ||
    values.length > 600 ||
    !Array.from(values).every((x) => Number.isFinite(x) && x >= 0.0001 && x <= 1e10) ||
    !Number.isInteger(start) ||
    start < 81 ||
    !Number.isInteger(split) ||
    split - start < 15 ||
    values.length - split < 12 ||
    !Number.isFinite(penalty) ||
    penalty < 0.1 ||
    penalty > 20
  )
    throw Error(
      "Expected monthly replay with positive data, 81 warm-up months, 12 selection, 3 embargo and 12 test months, penalty 0.1–20.",
    );
}
function replayHistory(spec) {
  validateReplay(spec);
  const { values, start, split, penalty } = spec;
  const rows = [];
  const zero = () => Object.fromEntries([...referencePlans, "simulation"].map((k) => [k, 0]));
  const selection = zero();
  let reference;
  const { state } = runAgents({
    initial: zero(),
    steps: values.length - start,
    capture: false,
    agents: [
      {
        id: "planner",
        decide({ tick }) {
          const t = start + tick - 1;
          return { action: capacityMenu(values.slice(0, t - 3), penalty) };
        },
      },
    ],
    settle({ tick, state, actions }) {
      const t = start + tick - 1;
      if (t === split)
        reference = referencePlans.reduce((a, b) => (selection[b] < selection[a] ? b : a));
      const plans = actions[0].action;
      const costs = zero();
      for (const k of Object.keys(costs)) {
        costs[k] = capacityLoss(plans[k], values[t], penalty);
        if (t <= split - 4) selection[k] += costs[k];
        if (t >= split) state[k] += costs[k];
      }
      rows.push({ t, knownThrough: t - 4, observed: values[t], plans, costs });
      return state;
    },
  });
  const improvement = state[reference] === 0 ? null : 1 - state.simulation / state[reference];
  return {
    config: structuredClone(spec),
    selection,
    rows,
    ends: { months: values.length - split, reference, costs: state, improvement },
  };
}
export { replayHistory, validateReplay, capacityLoss, trendPlan };
