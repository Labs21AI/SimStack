// SPDX-License-Identifier: MPL-2.0
import { pairedYears } from "./robust.mjs";
import { validateReplay, capacityLoss, trendPlan } from "./replay.mjs";

// Hold the latest known growth ratio fixed across each projection.
function futureBlocks(history, t) {
  const forecasts = (i) => {
    const scale = trendPlan(history, i) / history[i - 12];
    return [0, 1, 2].map((h) => history[i + h - 12] * scale);
  };
  const point = forecasts(t);
  const blocks = Array.from({ length: 60 }, (_, j) => {
    const i = t - 65 + j;
    return forecasts(i).map((v, h) => point[h] * (history[i + h] / v));
  });
  return { point, blocks };
}
function rampChoice(opening, move, paths, penalty, horizon) {
  let best = Infinity,
    choice;
  function walk(depth, level, first, loss) {
    if (depth === horizon) {
      if (loss < best) {
        best = loss;
        choice = first;
      }
      return;
    }
    for (const action of [0, -1, 1]) {
      const next = Math.max(0, level + action * move);
      const cost = paths.reduce((s, path) => s + capacityLoss(next, path[depth], penalty), 0);
      walk(depth + 1, next, depth === 0 ? next : first, loss + cost);
    }
  }
  walk(0, opening, null, 0);
  return choice;
}
function compareRamps(spec, rate = 0.05) {
  if (!Number.isFinite(rate) || rate <= 0 || rate > 1)
    throw Error("Choose a monthly change between 0 and 100%.");
  validateReplay(spec);
  const { values, split, penalty } = spec;
  if (split < 83) throw Error("Need 83 months before testing.");
  const initial = values[split - 12],
    move = initial * rate;
  const levels = { point: initial, greedy: initial, lookahead: initial };
  const costs = { point: 0, greedy: 0, lookahead: 0 },
    rows = [];
  for (let t = split; t < values.length; t++) {
    const { point, blocks } = futureBlocks(values.slice(0, t - 3), t);
    const horizon = Math.min(3, values.length - t);
    levels.point = rampChoice(levels.point, move, [point], penalty, horizon);
    levels.greedy = rampChoice(levels.greedy, move, blocks, penalty, 1);
    levels.lookahead = rampChoice(levels.lookahead, move, blocks, penalty, horizon);
    const losses = {};
    for (const key of Object.keys(levels)) {
      losses[key] = capacityLoss(levels[key], values[t], penalty);
      costs[key] += losses[key];
    }
    rows.push({ t, knownThrough: t - 4, levels: { ...levels }, observed: values[t], losses });
  }
  const saved = (k) => (costs[k] ? 1 - costs.lookahead / costs[k] : null);
  return {
    rows,
    ends: { initial, move, costs, vsGreedy: saved("greedy"), vsPoint: saved("point") },
  };
}
function auditRamps(series, rate = 0.05) {
  if (!Array.isArray(series) || !series.length || series.length > 12)
    throw Error("Choose 1–12 series.");
  const first = series[0];
  const n = first.values.length - first.split;
  if (
    n < 24 ||
    n % 12 ||
    series.some(
      (s) =>
        s.firstMonth !== first.firstMonth ||
        s.split !== first.split ||
        s.values.length !== first.values.length ||
        s.penalty !== first.penalty,
    )
  )
    throw Error("Use aligned full years.");
  const runs = series.map((s) => compareRamps(s, rate));
  function comparison(key) {
    return pairedYears(
      runs.map(({ rows }) =>
        Array.from({ length: n / 12 }, (_, i) =>
          rows
            .slice(i * 12, i * 12 + 12)
            .reduce(([b, l], r) => [b + r.losses[key], l + r.losses.lookahead], [0, 0]),
        ),
      ),
    );
  }
  return {
    rate,
    vsGreedy: comparison("greedy"),
    vsPoint: comparison("point"),
    domains: runs.map((r, i) => ({ id: series[i].id, ...r.ends })),
  };
}
export { compareRamps, auditRamps, futureBlocks };
