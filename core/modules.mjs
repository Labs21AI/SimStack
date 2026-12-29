// SPDX-License-Identifier: MPL-2.0
import { validateGraph, runGraph } from "./graph.mjs";
import { timelineFields } from "./timelines.mjs";

function moduleRecord(v, fields) {
  return (
    !!v &&
    typeof v === "object" &&
    !Array.isArray(v) &&
    Object.keys(v).length === fields.length &&
    fields.every((k) => Object.hasOwn(v, k))
  );
}
function moduleKey(x) {
  return (
    typeof x === "string" &&
    /^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(x) &&
    !Object.hasOwn(Object.prototype, x)
  );
}
function moduleText(x, n = 48) {
  return typeof x === "string" && x.trim().length > 0 && x.length <= n;
}
function validateModule(m) {
  if (
    !moduleRecord(m, [
      "version",
      "id",
      "release",
      "name",
      "description",
      "graph",
      "settings",
      "ports",
    ]) ||
    m.version !== "module-1" ||
    !moduleKey(m.id) ||
    !moduleText(m.name) ||
    !moduleText(m.description, 350) ||
    !moduleText(m.release, 24) ||
    !/^\d+\.\d+\.\d+$/.test(m.release)
  )
    throw Error("Check module name, ID, description and release.");
  validateGraph(m.graph);
  const slots = timelineFields(m.graph),
    used = new Set(),
    names = new Set();
  if (
    !Array.isArray(m.settings) ||
    m.settings.length > 24 ||
    !Array.isArray(m.ports) ||
    m.ports.length > 32
  )
    throw Error("Use at most 24 settings and 32 ports.");
  for (const s of m.settings) {
    if (
      !moduleRecord(s, ["key", "label", "rule", "field"]) ||
      !moduleKey(s.key) ||
      names.has(s.key) ||
      !moduleText(s.label)
    )
      throw Error("Use unique named settings.");
    const slot = slots.find((v) => v.rule === s.rule && v.field === s.field);
    if (!slot || used.has(slot)) throw Error("Check setting rule and field.");
    used.add(slot);
    names.add(s.key);
  }
  names.clear();
  for (const p of m.ports) {
    if (
      !moduleRecord(p, ["key", "entity", "attribute", "direction"]) ||
      !moduleKey(p.key) ||
      names.has(p.key) ||
      !["in", "out"].includes(p.direction) ||
      !moduleKey(p.attribute) ||
      !m.graph.entities.some((e) => e.id === p.entity && Object.hasOwn(e.attributes, p.attribute))
    )
      throw Error("Check module port names, directions and attributes.");
    names.add(p.key);
  }
  return true;
}
function instantiateModule(m, values = {}) {
  validateModule(m);
  if (!values || typeof values !== "object" || Array.isArray(values))
    throw Error("Expected a settings object.");
  const graph = structuredClone(m.graph);
  for (const [key, value] of Object.entries(values)) {
    const s = m.settings.find((x) => x.key === key);
    if (!s) throw Error("Unknown module setting.");
    const rule = graph.rules[s.rule];
    (s.field === "memory" || s.field === "target" ? rule.goal : rule)[s.field] = value;
  }
  validateGraph(graph);
  return graph;
}
function runModule(m, values = {}) {
  const graph = instantiateModule(m, values);
  const run = runGraph(graph);
  return { ...run, config: { ...structuredClone(m), graph } };
}
function moduleCatalog(items) {
  const entries = new Map();
  for (const m of items) {
    validateModule(m);
    const ref = m.id + "@" + m.release;
    if (entries.has(ref)) throw Error("Duplicate module release.");
    entries.set(ref, structuredClone(m));
  }
  return {
    list: () => Array.from(entries.keys()),
    get(ref) {
      if (!entries.has(ref)) throw Error("Unknown module release.");
      return structuredClone(entries.get(ref));
    },
  };
}
export { moduleRecord, moduleText, moduleKey, validateModule, instantiateModule, runModule, moduleCatalog };
