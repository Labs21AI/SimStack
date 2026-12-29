// SPDX-License-Identifier: MPL-2.0
import { prepareTimelines, timelineFields } from "./timelines.mjs";

// A finite Cartesian search with an optional second closing-balance constraint.
function optimizeTimeline(spec) {
  const { timeline, branch, direction, divisions, guard } = spec;
  if (
    spec.version !== "search-1" ||
    !["max", "min"].includes(direction) ||
    !Number.isInteger(divisions) ||
    divisions < 1 ||
    divisions > 20 ||
    !Number.isInteger(branch) ||
    branch < 0
  )
    throw Error("Check search settings.");
  const { finish } = prepareTimelines(timeline);
  const { graph, metric, fork } = timeline;
  const changes = timeline.branches[branch]?.changes;
  if (!changes) throw Error("Choose an existing alternative.");
  const slots = timelineFields(graph);
  const read = (state, key) => {
    const [id, k] = key.split(".");
    return state[id][k];
  };
  if (
    guard != null &&
    (!["atLeast", "atMost"].includes(guard.test) ||
      !Number.isSafeInteger(guard.limit) ||
      !graph.entities.some((e) =>
        Object.keys(e.attributes).some((k) => e.id + "." + k === guard.metric),
      ))
  )
    throw Error("Check the constraint metric and limit.");
  const axes = changes.map((c) => {
    const start = slots.find((s) => s.rule === c.rule && s.field === c.field).value;
    return [
      ...new Set(
        Array.from({ length: divisions + 1 }, (_, i) =>
          Math.round(start + ((c.value - start) * i) / divisions),
        ),
      ),
    ];
  });
  const count = axes.reduce((a, v) => a * v.length, 1);
  const size = graph.entities.reduce((s, e) => s + Object.keys(e.attributes).length, 0);
  if (
    count > 1024 ||
    count *
      (graph.steps - fork) *
      (size * (1 + graph.rules.filter((r) => r.goal).length) + graph.rules.length) >
      3e6
  )
    throw Error("Use fewer divisions, changes or steps.");
  const rows = [];
  function walk(values) {
    if (values.length < axes.length) {
      for (const v of axes[values.length]) walk([...values, v]);
      return;
    }
    const edits = changes.map((c, i) => ({ ...c, value: values[i] }));
    const state = finish(edits);
    const constraint = guard ? read(state, guard.metric) : null;
    const feasible =
      !guard || (guard.test === "atLeast" ? constraint >= guard.limit : constraint <= guard.limit);
    rows.push({
      edits,
      score: read(state, metric),
      constraint,
      feasible,
      changed: values.filter((v, i) => v !== axes[i][0]).length,
    });
  }
  walk([]);
  const valid = rows
    .filter((r) => r.feasible)
    .sort(
      (a, b) =>
        (direction === "max" ? b.score - a.score : a.score - b.score) || a.changed - b.changed,
    );
  return {
    config: structuredClone(spec),
    rows,
    ends: {
      metric,
      tested: count,
      feasible: valid.length,
      baseline: rows[0],
      best: valid[0] ?? null,
    },
  };
}
export { optimizeTimeline };
