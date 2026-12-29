// SPDX-License-Identifier: MPL-2.0
import { compile } from "./numeric.mjs";

// Each trial restarts its own stream. Branch-dependent draws can diverge within a trial.
function trialStream(seed, index) {
  let x = (seed + Math.imul(index + 1, 0x9e3779b9)) >>> 0;
  return () => {
    x = (x + 0x6d2b79f5) >>> 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function experiment(spec) {
  const { model: m, axes, direction = "max", goal } = spec;
  const steps = compile(m);
  if (
    m.runs < 2 ||
    !Number.isFinite(goal) ||
    !["max", "min"].includes(direction) ||
    !Array.isArray(axes) ||
    axes.length < 1 ||
    axes.length > 3
  )
    throw Error("Use 2+ runs, a numeric goal, min or max, and one to three axes.");
  const initial = Object.fromEntries(m.states);
  const names = new Set();
  const choices = axes.map(({ state, values }) => {
    if (
      !Object.hasOwn(initial, state) ||
      typeof state !== "string" ||
      names.has(state) ||
      !Array.isArray(values) ||
      !values.length ||
      values.length > 20 ||
      !values.every(Number.isFinite)
    )
      throw Error("Choose distinct starting states with 1–20 numeric values each.");
    names.add(state);
    return [...new Set([initial[state], ...values])];
  });
  const count = choices.reduce((a, b) => a * b.length, 1);
  if (count > 125 || (count + 2) * m.steps * m.runs * (m.states.length + m.rules.length) > 8000000)
    throw Error("Reduce the grid, steps or runs. Limit: 125 combinations and 8 million updates.");
  const baseline = Object.fromEntries(axes.map((a) => [a.state, initial[a.state]]));
  let grid = [{}];
  choices.forEach((values, i) => {
    grid = grid.flatMap((point) => values.map((v) => ({ ...point, [axes[i].state]: v })));
  });
  const sign = direction === "max" ? 1 : -1;
  function samples(point, offset) {
    const results = [];
    for (let i = 0; i < m.runs; i++) {
      const s = { ...initial, ...point, random: trialStream(m.seed, offset + i) };
      for (s.tick = 1; s.tick <= m.steps; s.tick++) for (const update of steps) update(s);
      results.push(s[m.metric]);
    }
    return results;
  }
  const mean = (row) => row.reduce((sum, x) => sum + x / row.length, 0);
  function describe(point, row) {
    const sorted = row.slice().sort((a, b) => a - b);
    const at = (q) => sorted[Math.ceil(q * m.runs) - 1];
    const avg = mean(row);
    if (!Number.isFinite(avg)) throw Error("Reduce input magnitudes.");
    return {
      point,
      mean: avg,
      p10: at(0.1),
      p90: at(0.9),
      goalRate: row.filter((x) => sign * (x - goal) >= 0).length / m.runs,
    };
  }
  const ranked = grid
    .map((point) => describe(point, samples(point, 0)))
    .sort((a, b) => sign * (b.mean - a.mean));
  const sensitivity = axes
    .map(({ state }) => {
      const means = ranked
        .filter(({ point }) =>
          axes.every((a) => a.state === state || point[a.state] === baseline[a.state]),
        )
        .map((r) => r.mean);
      return { state, range: Math.max(...means) - Math.min(...means) };
    })
    .sort((a, b) => b.range - a.range);
  const best = ranked[0].point;
  const base = samples(baseline, m.runs),
    chosen = samples(best, m.runs);
  const diffs = chosen.map((x, i) => sign * (x - base[i]));
  const improvement = mean(diffs);
  const standardError = Math.sqrt(
    diffs.reduce((s, d) => s + (d - improvement) ** 2, 0) / (m.runs * (m.runs - 1)),
  );
  if (![improvement, standardError, ...sensitivity.map((s) => s.range)].every(Number.isFinite))
    throw Error("Reduce input magnitudes.");
  const check = {
    baseline: describe(baseline, base),
    selected: describe(best, chosen),
    improvement,
    standardError,
  };
  return { spec: structuredClone(spec), ranked, sensitivity, check };
}
export { experiment };
