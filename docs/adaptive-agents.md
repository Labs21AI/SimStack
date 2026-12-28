# Agents with goals and memory

Open **World graph → Resupply → Compare policies**. Two stations share a depot. North wants to finish each step with 20 kits and South with 12. The depot starts with 70 and receives nine each step. North uses six per step and South uses four. The first two rules decide how much to ship. The order of those rules matters when stock runs low.

Drag the timeline to step 2. North started step 1 at its target and requested nothing. It used six kits. Now it holds 14. With 50% memory, the estimate of the next outside change moves from zero to −3. North requests nine kits to cover the current gap of six and the three expected departures. The inspector shows the request, actual delivery and closing gap.

## Add a decision to any graph

Edit a rule and choose **Agent with a target**. Set the target, memory and maximum units per step, then save. A transfer or increase can replenish a destination. A decrease can remove excess. A single agent acts in just one direction. A rule without a goal keeps its fixed amount. In chat, ask for a graph with a target, a per-step limit and a memory percentage. Review the output before replacing the canvas.

For example, this transfer rule sends up to 12 kits to North.

```json
{
  "from": "depot", "to": "north", "kind": "transfer",
  "watch": "kits", "minimum": 0, "attribute": "kits", "amount": 12,
  "goal": {"target": 20, "memory": 50}
}
```

Each rule with a goal owns a controller in the agent runtime. The target is an integer from 0 to 10 million. Memory is an integer percentage between 0 and 100. The controller subtracts its previous signed, settled action from the observed change in the destination. The remaining change includes consumption, production and other agents. It blends that observation with its previous forecast. Zero memory uses the latest observation, 50 retains half of the prior estimate, and 100 holds the initial zero forecast indefinitely.

Agents plan from the same opening state. They round the amount needed to approach the target after the predicted change, then clamp it to the interval from zero to the rule maximum. Conditions still gate execution. Earlier rules retain priority and incoming units are spendable next step. An agent can request more than it receives. An inactive rule records its proposed request but applies zero. Several agents can overshoot a shared target. Memory resets on replay. There is no training across runs.

## Reproduce the comparison

    node core/cli.mjs compare examples/resupply.json
    node core/cli.mjs compare examples/bursts.json
    node examples/agent-study.mjs

In JavaScript use compareGraphAgents(config) from core/index.mjs or pass a graph with goals to simstack_compare via MCP. Run exports include each agent's observation, forecast, requested amount, actual amount and absolute closing gap. The comparison reports total units moved and mean absolute gap per goal, including inactive steps. Keep goals in separate units. All agents switch policies together.

- Fixed requests the full amount whenever permitted.
- Reactive responds to the current balance alone.
- Adaptive also uses the forecast.

Each cell below gives the average absolute gap in kits over 24 steps, North / South. Lower is closer to target.

| Scenario | Fixed | Reactive | Adaptive |
|---|---:|---:|---:|
| Steady | 52.04 / 11.75 | 6.00 / 4.00 | 0.46 / 0.29 |
| Shortage | 7.13 / 11.50 | 12.00 / 10.75 | 10.33 / 10.92 |
| Bursts | 85.04 / 11.75 | 3.50 / 4.00 | 4.38 / 0.29 |

Shortage reduces opening depot stock to 12 and replenishment to five. North has first claim, so its fixed policy can leave South short. Bursts replaces North's steady use with 12 kits every third step starting at step 4. Both the timing and total consumption differ from steady demand. Compare policies within a row. Forecasting can lag a burst and cause excess shipments. These deterministic examples measure inventory tracking only. They cannot establish service quality, fair allocation or general intelligence.
