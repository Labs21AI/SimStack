// SPDX-License-Identifier: MPL-2.0
import { validateGraph, runGraph, simulateGraph } from "./graph.mjs";

function timelineFields(graph) {
  return graph.rules.flatMap((r, rule) =>
    ["amount", "minimum", ...(r.goal ? ["target", "memory"] : [])].map((field) => ({
      rule,
      field,
      value: (field === "target" || field === "memory" ? r.goal : r)[field],
    })),
  );
}
function prepareTimelines(spec) {
  const exact = (obj, keys) =>
    obj &&
    typeof obj === "object" &&
    !Array.isArray(obj) &&
    Object.keys(obj).length === keys.length &&
    keys.every((k) => Object.hasOwn(obj, k));
  if (
    !exact(spec, ["version", "graph", "fork", "metric", "branches"]) ||
    spec.version !== "timelines-1"
  )
    throw Error("Expected timelines-1.");
  const { graph, fork, metric, branches } = spec;
  validateGraph(graph);
  if (!Number.isInteger(fork) || fork < 0 || fork >= graph.steps)
    throw Error("Fork after an opening or completed step with at least one step left.");
  const metrics = graph.entities.flatMap((e) =>
    Object.keys(e.attributes).map((k) => e.id + "." + k),
  );
  if (!metrics.includes(metric)) throw Error("Choose an existing entity attribute.");
  if (!Array.isArray(branches) || !branches.length || branches.length > 3)
    throw Error("Choose one to three alternatives.");
  const names = new Set(["baseline"]),
    fields = timelineFields(graph);
  function revise(changes) {
    const copy = structuredClone(graph),
      seen = new Set();
    for (const change of changes) {
      if (!exact(change, ["rule", "field", "value"]))
        throw Error("Expected a rule, field and value.");
      const { rule, field, value } = change;
      const slot = fields.find((x) => x.rule === rule && x.field === field);
      if (!slot || seen.has(slot)) throw Error("Choose distinct, existing rule settings.");
      seen.add(slot);
      const r = copy.rules[rule];
      (field === "memory" || field === "target" ? r.goal : r)[field] = value;
    }
    validateGraph(copy);
    return copy;
  }
  for (const b of branches) {
    if (
      !exact(b, ["name", "changes"]) ||
      typeof b.name !== "string" ||
      !b.name.trim() ||
      b.name.length > 40 ||
      names.has(b.name.trim().toLowerCase())
    )
      throw Error("Give each timeline a unique name, up to 40 characters.");
    names.add(b.name.trim().toLowerCase());
    if (!Array.isArray(b.changes) || !b.changes.length || b.changes.length > 6)
      throw Error("Choose one to six changes per timeline.");
    revise(b.changes);
  }
  const base = runGraph(graph);
  const [id, key] = metric.split(".");
  const read = (f) => f.state[id][key];
  const series = [
    graph.entities.find((e) => e.id === id).attributes[key],
    ...base.frames.map(read),
  ];
  const checkpoint = base.frames[fork - 1];
  function play(changes) {
    const alt = simulateGraph(revise(changes), "adaptive", checkpoint);
    return [...series.slice(0, fork + 1), ...alt.frames.map(read)];
  }
  const finish = changes => simulateGraph(revise(changes), "adaptive", checkpoint).ends.state;
  return { series, play, finish, revise, checkpoint };
}
function runTimelines(spec) {
  const { series, play } = prepareTimelines(spec);
  const { fork, metric, branches } = spec;
  const paths = [
    { name: "Baseline", values: series },
    ...branches.map((b) => ({ name: b.name, values: play(b.changes) })),
  ];
  const ends = {
    fork,
    metric,
    paths: paths.map(({ name, values }) => {
      const first = values.findIndex((v, i) => v !== series[i]);
      return {
        name,
        final: values.at(-1),
        delta: values.at(-1) - series.at(-1),
        firstDifference: first < 0 ? null : first,
      };
    }),
  };
  return { config: structuredClone(spec), paths, ends };
}
export { runTimelines, timelineFields, prepareTimelines };
