// SPDX-License-Identifier: MPL-2.0
import { runAgents } from "./agents.mjs";

function validateGraph(c) {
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
    c.entities.length > 32 ||
    !Array.isArray(c.rules) ||
    c.rules.length > 96
  )
    throw Error("Expected graph-1 with 1–32 entities, 0–96 rules and 1–365 steps.");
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
      !keys(r, ["from", "to", "kind", "attribute", "amount", "watch", "minimum"]) ||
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

function runGraph(config) {
  validateGraph(config);
  const initial = Object.fromEntries(config.entities.map((e) => [e.id, e.attributes]));
  const frames = [];
  const { state } = runAgents({
    initial,
    steps: config.steps,
    capture: false,
    agents: [
      {
        id: "rules",
        decide: ({ state }) => ({
          action: config.rules.map((r) => state[r.from][r.watch] >= r.minimum),
        }),
      },
    ],
    settle({ state, actions, tick }) {
      // Reserve debits against opening quantities. No credit can be reused this step.
      const remaining = structuredClone(state);
      const events = config.rules.map((r, i) => {
        const active = actions[0].action[i];
        const debit = r.kind === "transfer" ? r.from : r.to;
        const k = r.attribute;
        const moved = !active
          ? 0
          : r.kind === "increase"
            ? r.amount
            : Math.min(remaining[debit][k], r.amount);
        if (r.kind !== "increase") {
          remaining[debit][k] -= moved;
          state[debit][k] -= moved;
        }
        if (r.kind !== "decrease") state[r.to][k] += moved;
        return { active, moved };
      });
      frames.push({ tick, state, events });
      return state;
    },
  });
  return {
    config: structuredClone(config),
    frames,
    ends: {
      state,
      limited: frames.reduce(
        (a, f) =>
          a + f.events.filter((v, i) => v.active && v.moved < config.rules[i].amount).length,
        0,
      ),
    },
  };
}
export { validateGraph, runGraph };
