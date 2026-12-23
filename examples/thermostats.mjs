// SPDX-License-Identifier: MPL-2.0
// A second domain: two rooms compete for one heating slot.
// Request heat below 19°C, remember the request until 21°C.
import { runAgents } from "../core/index.mjs";
export function heating(steps = 12) {
  return runAgents({
    initial: { north: 18, south: 20 },
    steps,
    agents: ["north", "south"].map((id) => ({
      id,
      memory: false,
      decide({ state, memory }) {
        const wants = memory ? state[id] < 21 : state[id] < 19;
        return { action: wants, memory: wants };
      },
    })),
    settle({ state, actions }) {
      const winner = actions.filter((a) => a.action).sort((a, b) => state[a.id] - state[b.id])[0];
      for (const { id } of actions) state[id] += id === winner?.id ? 1 : -0.25;
      return state;
    },
  });
}
