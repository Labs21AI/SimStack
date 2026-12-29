// SPDX-License-Identifier: MPL-2.0
import { simulateGraph, validateGraph } from "./graph.mjs";
function runPersistent(spec) {
  const { version, graph, steps, checkpoint } = spec;
  validateGraph(graph, true);
  const cost =
    graph.entities.length * (1 + graph.rules.filter((r) => r.goal).length) + graph.rules.length;
  if (
    version !== "persistent-1" ||
    !Number.isInteger(steps) ||
    steps < 1 ||
    steps > 100000 ||
    steps * cost > 2000000
  )
    throw Error("Use 1–100,000 steps within the graph workload budget.");
  let frame;
  if (checkpoint !== undefined) {
    const { tick, state, events } = checkpoint;
    const quantity = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1e14;
    if (
      checkpoint.version !== "checkpoint-1" ||
      JSON.stringify(checkpoint.graph) !== JSON.stringify(graph) ||
      !Number.isInteger(tick) ||
      tick < 1 ||
      tick + steps > 1e9 ||
      !state ||
      Object.keys(state).length !== graph.entities.length ||
      !graph.entities.every(
        (e) =>
          state[e.id] &&
          Object.keys(state[e.id]).length === Object.keys(e.attributes).length &&
          Object.keys(e.attributes).every((k) => quantity(state[e.id][k])),
      ) ||
      !Array.isArray(events) ||
      events.length !== graph.rules.length ||
      !graph.rules.every((r, i) => {
        const event = events[i];
        return (
          event &&
          quantity(event.moved) &&
          event.moved <= r.amount &&
          (!r.goal ||
            (quantity(event.opening) &&
              Number.isFinite(event.forecast) &&
              Math.abs(event.forecast) <= 1e14))
        );
      })
    )
      throw Error("Invalid checkpoint or different world.");
    frame = { tick, state, events };
  }
  let limited = 0;
  for (let left = steps; left > 0;) {
    const size = Math.min(left, 64);
    const batch = simulateGraph(
      { ...graph, steps: size },
      "adaptive",
      frame ? { ...frame, tick: 0 } : undefined,
      true,
    );
    const last = batch.frames.at(-1);
    frame = { ...last, tick: (frame?.tick ?? 0) + size };
    limited += batch.ends.limited;
    left -= size;
  }
  if (Object.values(frame.state).some((e) => Object.values(e).some((n) => n > 1e14)))
    throw Error("World exceeded quantity limit.");
  return {
    checkpoint: { version: "checkpoint-1", graph: structuredClone(graph), ...frame },
    ends: { tick: frame.tick, state: frame.state, limited },
  };
}
export { runPersistent };
