// SPDX-License-Identifier: MPL-2.0
import { prepareTimelines, timelineFields } from "./timelines.mjs";

// Enumerate once, then reuse the paths as the user scrubs through time.
function timelineDrivers(input, branch = 0) {
  const { series, play } = prepareTimelines(input);
  const spec = structuredClone(input);
  if (!Number.isInteger(branch) || branch < 0 || branch >= spec.branches.length)
    throw Error("Choose an existing timeline.");
  const { graph, fork, metric } = spec;
  const { name, changes } = spec.branches[branch];
  const slots = timelineFields(graph);
  const count = 1 << changes.length;
  // Cap large agent-state copies in the synchronous offline runtime.
  const attributes = graph.entities.reduce((n, e) => n + Object.keys(e.attributes).length, 0);
  const controllers = graph.rules.filter((r) => r.goal).length;
  if ((count - 1) * (graph.steps - fork) * (attributes * (controllers + 1) + graph.rules) > 3000000)
    throw Error(
      "Reduce the number of changes or shorten the remaining horizon for exact analysis.",
    );
  const subset = (mask) => changes.filter((_, i) => mask & (1 << i));
  const paths = Array.from({ length: count }, (_, mask) => (mask ? play(subset(mask)) : series));
  return function at(step = graph.steps) {
    if (!Number.isInteger(step) || step < 0 || step > graph.steps)
      throw Error("Choose an existing step.");
    const values = paths.map((p) => p[step]);
    const baseline = values[0],
      outcome = values.at(-1);
    // Subset differences isolate each interaction after lower-order terms.
    const parts = values.slice();
    for (let bit = 1; bit < count; bit *= 2) {
      for (let mask = 0; mask < count; mask++) if (mask & bit) parts[mask] -= parts[mask ^ bit];
    }
    const interactions = [];
    const rows = changes.map((change, i) => {
      const bit = 1 << i;
      const before = slots.find((s) => s.rule === change.rule && s.field === change.field).value;
      return {
        ...change,
        before,
        alone: parts[bit],
        leaveOut: outcome - values[(count - 1) ^ bit],
        contribution: parts[bit],
      };
    });
    // Equal division of every interaction gives the exact Shapley allocation.
    // Accumulate in sixtieths (LCM of 1..6) to avoid order-dependent ties.
    const units = rows.map((row) => row.alone * 60);
    for (let mask = 1; mask < count; mask++) {
      const terms = subset(mask);
      if (terms.length < 2 || !parts[mask]) continue;
      interactions.push({ changes: terms.map((t) => ({ ...t })), effect: parts[mask] });
      for (let i = 0; i < rows.length; i++)
        if (mask & (1 << i)) units[i] += parts[mask] * (60 / terms.length);
    }
    const delta = outcome - baseline;
    if (units.reduce((a, b) => a + b, 0) !== 60 * delta)
      throw Error("Attribution failed reconciliation.");
    rows.forEach((row, i) => (row.contribution = units[i] / 60));
    rows.sort(
      (a, b) =>
        Math.abs(b.contribution) - Math.abs(a.contribution) ||
        a.rule - b.rule ||
        a.field.localeCompare(b.field),
    );
    interactions.sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect));
    const extreme = (value) => ({ value, changes: structuredClone(subset(values.indexOf(value))) });
    return {
      name,
      metric,
      fork,
      step,
      combinations: count,
      baseline,
      outcome,
      delta,
      rows,
      interactions,
      jointEffect: delta - rows.reduce((s, r) => s + r.alone, 0),
      lowest: extreme(Math.min(...values)),
      highest: extreme(Math.max(...values)),
    };
  };
}
export { timelineDrivers };
