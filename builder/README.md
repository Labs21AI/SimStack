# Create a simulation

Download [SimStack.html](SimStack.html) with **Download raw file** and open it locally.
The standalone file includes the model editor and runtime. No account, installation,
provider key or network connection is required for simulations.

## First run

Choose **Run simulation** to see how many orders arrive. Change the routing policy
and use **Compare both** to see what changed. The pencil edits the scenario.
On phones, expand **Edit blocks, time & files** to adjust the model or save it.

Open **Connected world ▾** next to SimStack to switch workspaces, compare outcomes
or open a lab. The button shows your current workspace. **Templates** applies to
that workspace. **Build with AI** stays available in the header.

## World graph

Build a custom system from entities and conditional rules. Open World graph and choose Water or Audience. Select Edit with AI to revise a saved graph in chat, or work entirely offline with the visual editor. [See the graph guide](../docs/graph.md).


## Agent experiment

Choose **Templates → Warehouse outage** and **Compare both**. Replay day 3.
East has no open exit, so the adaptive dispatcher sends orders to West first.
Switch to Fixed order and rerun to see orders build up at East. The comparison
uses the same inputs for each method. A tie is expected when routing cannot change
throughput. Hover, focus or tap a question mark for help. Escape closes the tip.

The world export preserves the policy. Advanced copies use fixed ordering.
Recorded demand arrays and custom ranking hooks are developer features. See the
[runtime and CLI guide](../docs/runtime.md) for their replay requirements.

## First experiment · connected world

Select **Run simulation**. Each day 120 orders arrive and two warehouses process them.
Select the dashed connection from the store to the east warehouse. Its pause lasts
three days. Set the pause duration to 0, apply and rerun. In this example, deliveries
rise from 1,080 to 1,200. Drag the replay slider to inspect where orders waited.

- **Connected world** starts with a map. Use Templates to try a commute, a support
  desk or a new world. The pencil edits the scenario and the name of the quantity.
  Drag or tap a block to add it. Choose Connect two blocks to route units. Selecting
  a connection lets you adjust its limit or schedule a pause. Removing a block
  also removes its incident links. Save before switching templates.
- **Social reach** opens the existing audience simulator with 10,000 people and
  three platforms. Tap the checked channels to remove them or add others.
- **Advanced** opens the numerical model editor. View rules copies the active world
  into Advanced and replaces any previous advanced draft. The copy is independent.
  Node identifiers appear in the confirmation dialog. Editing formulas never
  rewrites the original map.

### World semantics

Each named entity has a starting balance. Sources add a fixed amount before every
step. Links first move available units from sources to routes, then from routes
to destinations. Fixed mode uses link order. Adaptive mode ranks routes by available exit capacity and remembered queues. Each link can pause
once for a number of steps including the start step. A route can accumulate a queue.
Disconnected entities retain their stock. Units may cross two links in one step.
Destinations start empty and accumulate deliveries. The final total is a derived
metric and must not be counted again when checking conservation.

The map supports 3–12 entities, up to 24 directed links, one resource type,
integer amounts and a deterministic clock. These are illustrative flows. The agents follow explicit rules. There is no travel time or learned policy.
Changing the time unit relabels rates without converting them.

Save a world or export its report. Import either in Connected world. For headless
replay import `runWorldModel` from `engine.mjs`, then call
`runWorldModel(data.world ?? data)`. Capture is available
for single runs and returns numeric state snapshots from zero through the final step.

## Advanced example


Choose **Advanced** and press **Run simulation**. The default bridge starts with 32 vehicles waiting.
Arrivals vary from 13 to 23 per minute. Capacity falls from 24 to 6 at minute 15
and recovers at minute 35. Move the timeline slider to inspect the queue across
100 runs. Change the second event to minute 25, then rerun and compare the final
mean. The model uses continuous vehicle equivalents, so counts can be fractional.

**Templates** also includes cash runway, battery reserves, a bouncing ball, support
queues, an empty rule list for custom models and a separate audience simulator.
The ball uses a deliberately coarse one-second step. These are teaching examples.

## Create a new domain

Select **Custom model**. Rename the initial state to inventory and set it to 50.
Add a second state called delivered at 0. Add a Transfer from inventory to
delivered with formula min(5, inventory). Add an Event for inventory at step 6
with value 20. Track delivered. After 20 steps the delivered total should be 70.
Save the model, or export the report with its model and output series. Import
either JSON file to rerun. Save before switching templates or closing the page.

| Block | Effect |
| --- | --- |
| State | Named numeric value initialized at the start of every run |
| Add | Increase or decrease the target by an expression |
| Set | Replace the target with an expression |
| Transfer | Move a nonnegative amount up to the available source balance |
| Event | Add a signed amount once at a specific step |

Drag a block over a rule to insert before it or tap to append. Use arrows to reorder.
Later blocks see earlier changes in the same step. The clock label never converts
units. Use consistent units in formulas. State names use letters, digits and underscores,
start with a letter and have at most 24 characters.

Expressions support decimal numbers, state names, tick (one-based), parentheses,
arithmetic (+ - * /), comparisons (< <= == != >= >), min, max, uniform and
if(condition, yes, no). Only the selected conditional branch runs. Example:
`if(tick > 10, uniform(5, 8), 1)`. The parser does not evaluate JavaScript.

## Use the runtime without the editor

Use an exported model with Node 20+ or import engine.mjs from another JS app.

```js
import { readFileSync } from "node:fs";
import { execute } from "./builder/engine.mjs";
const model = JSON.parse(readFileSync("SimStack-model.json", "utf8"));
const { path, ends } = execute(model);
console.log(path.at(-1), ends);
```

The version 1 model contains name, unit, steps, seed, runs, metric, states
([name, initial value]) and ordered rules ([kind, target, expression, optional
parameter]). The fourth field is a destination for move and a step for event.
The runtime resets states each run and advances one seeded random stream.
The path includes step zero, the arithmetic mean and nearest-rank P10/P90 at each
step. This band describes simulated variation, not confidence in a forecast.
Ends contains final means for every state. Comparing two runs with changed draw
counts does not ensure paired samples. The Python paired comparison API is separate.

Limits: 20 states, 40 rules, 150 characters per expression, 500 steps, 1,000 runs
and two million state/rule updates. To edit the runtime, change core/numeric.mjs, then
run `python builder/embed.py` to refresh the offline file. CI checks parity.

## Scope and design references

The common runtime is for numeric, fixed-step systems. Specialized solvers should
keep their native state, time resolution and validation. The following are design
references only. No third-party engine is bundled or connected.

| Reference | Design lesson |
| --- | --- |
| [Genesis](https://github.com/Genesis-Embodied-AI/genesis-world), [Newton](https://github.com/newton-physics/newton), [SOFA](https://github.com/sofa-framework/sofa) | Separate scenario definitions from numerical solvers. A motion example cannot replace contact or material physics. |
| [Mock](https://github.com/nuysoft/Mock) | Generate repeatable synthetic inputs independently of the output viewer. |
| [SUMO](https://github.com/eclipse-sumo/sumo) | Keep units, time and capacity explicit. An aggregate queue does not represent individual routes. |
| [ChampSim](https://github.com/ChampSim/ChampSim) | Future trace adapters should replay recorded inputs independently of simulated outputs. |
| [Mesa](https://github.com/mesa/mesa) | Keep agent scheduling separate from aggregate state updates. |
| [VirusBroadcast](https://github.com/KikiLetGo/VirusBroadcast) | Label simplified assumptions and distinguish synthetic inputs from calibrated observations. |
| [Adversary simulation collection](https://github.com/S3N4T0R-0X0/APTs-Adversary-Simulation) | Distinguish scenario libraries from runtimes. No external scenario execution. |

## Audience template

Choose **Audience · social platforms** to use the specialized browser model.
Its JSON export is a report only. Configure its seed in Settings and switch its
presets using Templates → More audience templates.

The browser runs a discrete-time exposure model in JavaScript, independent of
the Python paired Monte Carlo API. It represents people as exchangeable trials,
without identities, follower graphs, posts or individual AI calls.

For N users, initialize fresh contacts to round(N × initial reach). Each day,
each remaining person tries channels in shuffled order until one succeeds.
Channel probability is min(1, multiplier × (discovery + reshare × yesterday's fresh / N)).
Rates are fractions here. Only the first success counts. Day zero is unattributed.
This assumes universal platform membership and no repeated exposures.
The seed replays a configuration. Different numbers of channels change the random
stream, so a difference between two sample paths is not a causal estimate.
Scenario text is descriptive and does not change these probabilities.

## Conversational builder

[Build and revise all five model types](../docs/conversations.md)
using **Build with AI**. Choose **Try queue example** to start offline.

## Optional OpenAI analysis

From the repository root, run `python3 builder/launch.py` (Windows: `py builder/launch.py`).
This opens a loopback-only app. Run a scenario, click **AI analysis**, then enter
your own OpenAI API key. The launcher sends one request to the Responses API
using gpt-4.1-mini. It includes scenario text and aggregate run data.
Provider billing and data policies apply. Avoid sensitive inputs.
The app does not store credentials or include them in exports. Keep the terminal
open during use and stop with Ctrl+C. Do not expose the launcher to a network.

## Browser checks

Install Playwright in a test environment with `python -m pip install playwright`,
then `python -m playwright install chromium` and `python builder/check_browser.py`.
The AI call is mocked. No key or paid API request is required.
