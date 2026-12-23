// SPDX-License-Identifier: MPL-2.0
// Each tick has a read-only planning phase followed by a single settlement.
function runAgents({ initial, steps, agents, settle, onStep, capture = true }) {
  if (!Number.isInteger(steps) || steps < 1 || steps > 100000) throw Error("Expected 1–100000 steps");
  if (!Array.isArray(agents) || !agents.length || typeof settle !== "function")
    throw Error("Provide agents and a settlement function");
  const ids = new Set();
  const roster = agents.map(({ id, decide, memory = null }) => {
    if (typeof id !== "string" || !id.trim() || ids.has(id) || typeof decide !== "function")
      throw Error("Each agent needs a unique ID and a decision function");
    ids.add(id);
    return { id, decide, memory: structuredClone(memory) };
  });
  let state = structuredClone(initial);
  const frames = [];
  for (let tick = 1; tick <= steps; tick++) {
    const actions = roster.map((agent) => {
      const plan = agent.decide({
        tick,
        id: agent.id,
        state: structuredClone(state),
        memory: structuredClone(agent.memory),
      });
      if (!plan || !Object.hasOwn(plan, "action") || typeof plan.then === "function")
        throw Error("Expected a synchronous action from " + agent.id);
      if (Object.hasOwn(plan, "memory")) agent.memory = structuredClone(plan.memory);
      return { id: agent.id, action: structuredClone(plan.action) };
    });
    const next = settle({ tick, state: structuredClone(state), actions: structuredClone(actions) });
    if (next === undefined || typeof next?.then === "function")
      throw Error("Settlement must return the next state synchronously");
    state = structuredClone(next);
    const frame = { tick, state, actions };
    if (onStep) onStep(structuredClone(frame));
    if (capture) frames.push(frame);
  }
  return {
    state: structuredClone(state),
    memory: Object.fromEntries(roster.map((a) => [a.id, a.memory])),
    frames,
  };
}
export { runAgents };
