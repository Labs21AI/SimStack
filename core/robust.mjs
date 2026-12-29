// SPDX-License-Identifier: MPL-2.0
import { replayHistory } from "./replay.mjs";

// Reuse the same calendar blocks across all policies and domains.
// No model refitting or policy reselection within a bootstrap replicate.
const pairedMean = (xs) =>
  xs.length && xs.every(Number.isFinite) ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
function auditHistory(series, seed = 2026) {
  if (!Array.isArray(series) || !series.length || series.length > 12 || !Number.isInteger(seed))
    throw Error("Expected one to twelve aligned series and an integer seed.");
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
    throw Error("Align dates, costs and complete test years.");
  const years = n / 12;
  const totals = series.map((spec) => {
    const { rows, ends } = replayHistory(spec);
    const test = rows.slice(-n);
    return Array.from({ length: years }, (_, i) =>
      test
        .slice(i * 12, i * 12 + 12)
        .reduce(
          ([base, sim], r) => [base + r.costs[ends.reference], sim + r.costs.simulation],
          [0, 0],
        ),
    );
  });
  return {
    ...pairedYears(totals, seed),
    sensitivity: [1, 2, 3, 5].map((penalty) => ({
      penalty,
      mean: pairedMean(series.map((s) => replayHistory({ ...s, penalty }).ends.improvement)),
    })),
  };
}
function pairedYears(totals, seed = 2026) {
  const years = totals[0].length;
  function score(domain, indices) {
    let base = 0,
      sim = 0;
    for (const i of indices) {
      base += domain[i][0];
      sim += domain[i][1];
    }
    return base ? 1 - sim / base : null;
  }
  const all = Array.from({ length: years }, (_, i) => i);
  const impact = totals.map((d) => score(d, all));
  let state = seed >>> 0;
  const draws = Array.from({ length: 2000 }, () => {
    const indices = all.map(() => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return Math.floor((years * state) / 4294967296);
    });
    return pairedMean(totals.map((d) => score(d, indices)));
  });
  const sorted = draws.filter(Number.isFinite).sort((a, b) => a - b);
  return {
    mean: pairedMean(impact),
    impact,
    withoutDomain: impact.map((_, i) => pairedMean(impact.filter((_, j) => i !== j))),
    withoutYear: all.map((i) =>
      pairedMean(
        totals.map((d) =>
          score(
            d,
            all.filter((j) => i !== j),
          ),
        ),
      ),
    ),
    interval: sorted.length === draws.length ? [sorted[49], sorted[1949]] : null,
  };
}
export { auditHistory, pairedYears };
