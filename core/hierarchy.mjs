// SPDX-License-Identifier: MPL-2.0
import { validateGraph, runGraph } from "./graph.mjs";
import { moduleRecord, moduleText, moduleKey, instantiateModule, moduleCatalog } from "./modules.mjs";

// Flatten once. Only leaf entities hold quantities. Ancestors are read-only sums.
function compileHierarchy(spec) {
  if (
    !moduleRecord(spec, ["version", "steps", "modules", "root", "links", "metrics"]) ||
    spec.version !== "hierarchy-1" ||
    !Array.isArray(spec.modules) ||
    !spec.modules.length ||
    spec.modules.length > 32 ||
    !Array.isArray(spec.links) ||
    spec.links.length > 96 ||
    !Array.isArray(spec.metrics) ||
    !spec.metrics.length ||
    spec.metrics.length > 8 ||
    !spec.metrics.every(moduleKey) ||
    new Set(spec.metrics).size !== spec.metrics.length
  )
    throw Error("Check hierarchy-1 modules, links and additive metrics.");
  const catalog = moduleCatalog(spec.modules);
  const graph = { version: "graph-1", steps: spec.steps, entities: [], rules: [] };
  const nodes = [],
    ids = new Set(),
    ports = new Map(),
    settings = [],
    labels = [];
  function visit(n, parent, depth) {
    if (
      depth > 8 ||
      nodes.length >= 96 ||
      !moduleKey(n?.id) ||
      !moduleText(n.name) ||
      ids.has(n.id)
    )
      throw Error("Use distinct node IDs and at most eight levels.");
    ids.add(n.id);
    const row = { id: n.id, name: n.name, parent, entities: [], children: [] };
    nodes.push(row);
    if (moduleRecord(n, ["id", "name", "children"])) {
      if (!Array.isArray(n.children) || !n.children.length || n.children.length > 32)
        throw Error("A group needs 1–32 children.");
      for (const child of n.children) {
        const added = visit(child, n.id, depth + 1);
        row.entities.push(...added.entities);
        row.children.push(added.id);
      }
    } else {
      if (!moduleRecord(n, ["id", "name", "ref", "values"]) || typeof n.ref !== "string")
        throw Error("Check the module instance.");
      const m = catalog.get(n.ref),
        local = instantiateModule(m, n.values);
      const map = new Map();
      for (const e of local.entities) {
        const id = "e" + graph.entities.length;
        map.set(e.id, id);
        row.entities.push(id);
        graph.entities.push({ ...e, id, name: (n.name + " / " + e.name).slice(0, 48) });
        labels.push({ id, owner: n.id, local: e.id, name: e.name });
      }
      for (const s of m.settings) {
        const r = local.rules[s.rule];
        settings.push({
          owner: n.id,
          key: s.key,
          label: s.label,
          rule: graph.rules.length + s.rule,
          field: s.field,
          value: (s.field === "memory" || s.field === "target" ? r.goal : r)[s.field],
        });
      }
      for (const r of local.rules)
        graph.rules.push({ ...r, from: map.get(r.from), to: map.get(r.to) });
      for (const p of m.ports) ports.set(n.id + "." + p.key, { ...p, entity: map.get(p.entity) });
    }
    return row;
  }
  visit(spec.root, null, 1);
  const links = [];
  for (const l of spec.links) {
    if (
      !moduleRecord(l, ["from", "to", "amount"]) ||
      typeof l.from !== "string" ||
      typeof l.to !== "string"
    )
      throw Error("Check port link.");
    const a = ports.get(l.from),
      b = ports.get(l.to);
    if (!a || !b || a.direction !== "out" || b.direction !== "in" || a.attribute !== b.attribute)
      throw Error("Connect an output to an input of the same attribute.");
    links.push({ ...l, rule: graph.rules.length, attribute: a.attribute });
    graph.rules.push({
      kind: "transfer",
      from: a.entity,
      to: b.entity,
      watch: a.attribute,
      attribute: a.attribute,
      minimum: 0,
      amount: l.amount,
    });
  }
  if (!spec.metrics.every((k) => graph.entities.some((e) => Object.hasOwn(e.attributes, k))))
    throw Error("Missing additive attribute.");
  const cols = Math.ceil(Math.sqrt(graph.entities.length));
  graph.entities.forEach((e, i) => {
    e.x = Math.round(((i % cols) * 100) / Math.max(1, cols - 1));
    e.y = Math.round(
      (Math.floor(i / cols) * 100) / Math.max(1, Math.ceil(graph.entities.length / cols) - 1),
    );
  });
  validateGraph(graph);
  return { graph, nodes, settings, links, labels };
}
function runHierarchy(spec) {
  const model = compileHierarchy(spec),
    run = runGraph(model.graph);
  const frames = run.frames.map((f) => {
    const totals = Object.fromEntries(
      model.nodes.map((n) => [
        n.id,
        Object.fromEntries(
          spec.metrics.map((k) => [
            k,
            n.entities.reduce((sum, id) => sum + (f.state[id][k] ?? 0), 0),
          ]),
        ),
      ]),
    );
    return { ...f, totals, flows: model.links.map((l) => f.events[l.rule].moved) };
  });
  return {
    config: structuredClone(spec),
    ...model,
    frames,
    ends: {
      totals: frames.at(-1).totals,
      transfers: model.links.map((l, i) => ({
        from: l.from,
        to: l.to,
        attribute: l.attribute,
        total: frames.reduce((s, f) => s + f.flows[i], 0),
      })),
    },
  };
}
export { compileHierarchy, runHierarchy };
