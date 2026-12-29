# Building simulations without the editor

The JavaScript entry point is [core/index.mjs](../core/index.mjs). Use Node 20+
from the repository root. The runtime has no install step and makes no API calls.
The offline editor embeds the same functions. The Python package independently
provides paired statistical comparisons.

## Five-minute experiment

```sh
node core/cli.mjs validate examples/dispatch.json
node core/cli.mjs run examples/dispatch.json > run.json
node core/cli.mjs compare examples/dispatch.json --summary
node core/cli.mjs compare examples/dispatch.json --demand examples/demand.json --summary
node core/cli.mjs run run.json --summary
```

The warehouse receives 100 orders per day. East can handle 80 but its exit closes on
days 3–5. West can handle 70. Fixed priority still sends 80 to East every day,
leaving 240 there. Adaptive agents send 70 to West on each closed day, hold
the remaining 30 at the source and clear that queue after reopening.

| Input | Fixed | Adaptive | Adaptive minus fixed |
| --- | ---: | ---: | ---: |
| Constant, 800 arrivals | 560 | 800 | +240 |
| Recorded example, 760 arrivals | 590 | 760 | +170 |

These are synthetic, deterministic cases. A counterexample in the tests has
two sources with 60 orders each. One has a dedicated route with 70 slots and a
shared one with 80. The other can use only the shared route. Greedy dispatch
to the largest route first yields 80 deliveries. Dedicated-first yields 120.
This local decision rule does not optimize the network.

Use a file or `-` for stdin. Errors go to stderr with a nonzero status.
Validation executes the bounded model to check runtime expressions. A summary
contains final states or policy totals. A full comparison contains two reports.
A demand file maps source IDs to arrays of arrivals, one integer from zero to
one million per step. It replaces the rate at each specified source. Other sources
keep their configured rates. The CLI accepts numeric v1 models and world-1 maps.
Use the browser for the separate social exposure model.

## Compose your own agents

```js
import { runAgents } from "./core/index.mjs";

const run = runAgents({
  initial: { stock: 4 },
  steps: 5,
  agents: [{
    id: "buyer",
    memory: 0,
    decide({ state, memory }) {
      const buy = state.stock < 2 ? 4 : 0;
      return { action: buy, memory: memory + buy };
    }
  }],
  settle({ state, actions }) {
    return { stock: state.stock + actions[0].action - 1 };
  }
});
console.log(run.state, run.memory); // stock 3, buyer purchased 4
```

Each tick from 1 through steps has two phases. Every agent receives an isolated
copy of the same opening state plus its private memory. Return an action and
optionally updated memory. Omitted memory persists. The settlement function
receives the opening state and ordered actions, and returns the next state.
Only settlement should allocate shared resources. Agents predict requests,
so an action may differ from what is received. See the [heating example](../examples/thermostats.mjs)
for two thermostats sharing one heating slot.

All callbacks are synchronous and trusted developer code. Use structured-cloneable
data, unique agent IDs and 1–100,000 steps. Keep inputs small because the runtime
copies state per agent. Use `capture: false` and `onStep(frame)` to stream instead of
retaining all frames. Callbacks must be deterministic for replay. No language
model, plugin code or network request is loaded from JSON.

## Extend routing without rewriting settlement

```js
import { readFileSync } from "node:fs";
import { runWorldModel } from "./core/index.mjs";
const world = JSON.parse(readFileSync("examples/dispatch.json", "utf8"));
const report = runWorldModel(world, {
  policy: "adaptive",
  rank: ({ usable, recent }) => usable - 0.2 * recent,
  onStep: ({ tick, state }) => console.log(tick, state.delivered)
});
console.log(report.decisions[2]);
```

The callback receives source id, tick, destination to, queue, recent, downstream
exit capacity, incoming link limit and usable slots. Higher finite scores go first.
Equal scores keep link order. The dispatcher rechecks remaining capacity at
allocation time, including allocations from other sources. Fixed order permits
hub backlogs. Adaptive mode caps new transfers at available exit slots.
Each source remembers half the previous estimate plus half the observed opening
queue. The first estimate is the initial queue. Adaptive ranking prefers usable
capacity, then the smaller prior estimate, then link order.

History includes step zero. Decisions contain ordered proposals and actual
moves, including zero transfers. Final memory is keyed by source. Each step
checks that total resource stock increased only by arrivals. The delivered
counter duplicates sink balances and must be excluded from inventory totals.
Use `comparePolicies(world, { demand })` to replay the same input twice. To
reproduce a custom ranking, retain the code and its version alongside the JSON.
The CLI rejects custom-ranked reports because it cannot restore callbacks.
Use `runWorldModel` for policy-aware runs. The legacy `worldModel` function
always compiles fixed priority for the numeric editor.

## Extending the project

1. Reproduce an issue with a small synthetic fixture. Include the seed, time
   unit, policy, expected invariant and actual output when reporting it.
2. Prototype behaviors locally with the public functions. Keep state transitions
   independent of HTML, provider keys and mutable global variables.
3. Test both successful decisions and a failure case. Run `npm test` and
   `python -m unittest discover -s tests`.
4. For core changes, run `python builder/embed.py`, then check parity with
   `python builder/embed.py --check`. Run the [browser tests](../builder/README.md)
   if you changed the editor or runtime.

The [contribution policy](../CONTRIBUTING.md) currently accepts feedback only.
