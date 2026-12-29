# SimStack

[Historical decision benchmark](docs/history.md) · Open **Timelines → Historical evidence** or replay four US activity series with `node examples/history/run.mjs`.
[Replication results](docs/replication.md) · See where planning helped, tied or cost more across 13 activity series.
[Feedback and AI study](docs/feedback.md) · Six historical replays and 5,000 held-out synthetic capacity decisions.

An open-source simulation framework for AI agents and humans to explore possible futures, evaluate decisions and optimize outcomes.

Use the JavaScript runtime for agent decisions and connected worlds, the offline
builder for interactive experiments, or the Python package for paired Monte Carlo
comparisons. Each works independently without runtime dependencies.

[Decision experiments](docs/decisions.md) · Find settings, test uncertainty, resume worlds, check historical fit and compare automated decisions.

## One engine for many kinds of worlds

Model a town sharing water with an orchard, an audience responding to a creator, or a factory waiting for parts. Start with entities, give them measurable attributes and connect them with rules.

### Target architecture

```mermaid
flowchart TD
    A[AI + Visual Simulation Builder] --> B[Universal Simulation Engine]
    B --> C[Agents and behaviors]
    B --> D[Resources and constraints]
    B --> E[Events and interactions]
    B --> F[Learning and adaptation]
    C --> G[Domain modules]
    D --> G
    E --> G
    F --> G
    G --> H[Economies]
    G --> I[Social networks]
    G --> J[Businesses]
    G --> K[Cities and societies]
    G --> L[Virtual worlds]
    G --> M[Logistics and infrastructure]
    G --> N[Scientific simulations]
```

**Available today** — The [entity graph](docs/graph.md) runs conditional rules and [agents with goals and memory](docs/adaptive-agents.md) on the shared agent runtime. The builder also includes AI-assisted drafting and specialized models for populations, social reach, operations and economies. These models still use their own formats.

**Planned** — Bring the domain models together, expand learning across runs and add dedicated city, virtual world and scientific modules. The diagram shows the direction of the project.

### Try a simulation

Choose **Nested worlds → Lower north pump** to [trace a local change across two islands](docs/nested-worlds.md). Drill into a village and return to the whole world at the same step.


Open **Modules** to preview, tune or share a reusable simulation. [Build a module with the JavaScript SDK](docs/modules.md).


Choose **Timelines** to [compare alternate futures](docs/timelines.md) side by side, or choose **Branch here** at a step in World graph.

Select an alternative and choose **Rank changes** to [see how much each edit contributed](docs/timelines.md#which-changes-mattered), including effects that depend on other edits.


Open [builder/SimStack.html](builder/SimStack.html) locally and choose **World graph**. Try Water or Audience, drag the entities, connect a pair and save a rule. Run the model and scrub through the results. No API key is required.

Try **World graph → Resupply → Compare policies**. Inspect how two agents share supplies, then switch to **Bursts** to see when memory hurts. [Replay the three experiments](docs/adaptive-agents.md#reproduce-the-comparison).

For an AI-assisted revision, choose **Edit with AI** in World graph. [Preview and compare the proposed rules](docs/graph.md#design-or-revise-a-graph-in-chat) before replacing your model.

Run the same engine on two different systems with Node.js 20 or newer.

```sh
node core/cli.mjs run examples/water.json --summary
node core/cli.mjs run examples/attention.json --summary
```


Try [Capacity lab](docs/capacity.md) for freight, compute and maintenance workloads, with editable routes, shared backup and a one-click bottleneck comparison. Try the **Order pipeline** preset.

Explore the [financial network](docs/network.md) in **Economy → Financial network** to trace mortgage losses into company payroll. See the [paired study of 1,100 runs](docs/network-study.md).


## Explore business cycles

Open **Economy → Business cycles** in the [builder](builder/SimStack.html).
Follow production and sales through a contraction, inspect individual firms
and test credit limits or benefits. [See the 900-run study and model assumptions](docs/cycles.md).

## Zoom into a company

Choose **Economy → Harbour Works** in the [builder](builder/SimStack.html).
Change invoice terms, inspect payroll and zoom out to track retail spending.
[Explore the nested model and replay it from the CLI](docs/economy.md).

## Build with AI

Run `python3 builder/launch.py`, choose **Build with AI** and enter your
OpenAI API key. Ask a question, review assumptions, run a preview and
revise the model in conversation. Copy a model from Social reach, People,
Connected world or Advanced, then pin the baseline to compare revisions.
Try **Build with AI → Try social comparison** offline without a key.
Use another assistant by copying prompts.
[Conversation guide and provider API](docs/conversations.md)

## Connect your assistant

[Set up the optional local MCP server](mcp/README.md) to let an assistant
load examples, run models, compare routing policies and test decisions.
The standalone builder and core runtime still work without npm packages.

## Run an experiment from the terminal

With Node.js 20+ in a checkout, run

```sh
node core/cli.mjs compare examples/dispatch.json --summary
```

The example compares two dispatch policies through a warehouse outage.
The same 800 orders yield 560 deliveries with fixed routing and 800 with
adaptive routing. A competing-source test shows where adaptive routing loses.

[Runtime guide](docs/runtime.md) · [Agent API](core/index.mjs) ·
[Two thermostats competing for heat](examples/thermostats.mjs) ·
[Report a model issue](https://github.com/Labs21AI/SimStack/issues/new?template=model-feedback.md)

## Compare decision inputs

Run `node core/cli.mjs experiment examples/staffing.json --summary` or choose
**Experiments → Compare** in the builder. Test 24 price and staffing choices,
see which input matters most around the baseline, and check the selected
choice on fresh trials. [Build your own experiment](docs/experiments.md).

## Visual builder

[Open the builder guide](builder/README.md) or download [SimStack.html](builder/SimStack.html)
and open it in a browser. Connect sources, routes and destinations and replay the flow.
Switch to Social reach to combine platforms or Advanced to build custom rules.
Export your model for replay in the editor or the standalone JavaScript runtime.
The optional Python launcher adds an AI report. Simulations work offline.

## Python 3.10+ · run from the repository root

```sh
python -m examples.campaign
python -m unittest discover -s tests -v
```

For use in another project, install this local checkout with `python -m pip install .`
in a clean virtual environment. No registry release is implied.

## Compare two decisions

```python
from simstack import compare

results = compare(
    draw=lambda rng: rng.randint(50, 150),
    strategies={
        "current": lambda orders: 20 * orders,
        "automation": lambda orders: 25 * orders - 450,
    },
    baseline="current", goal=2000, runs=10_000, seed=42,
)
print(results["automation"])
```

Automation saves 5 per order and costs 450. It breaks even at 90 orders.
The win rate estimates how often orders exceed 90. The goal rate counts
outcomes at or above 2,000, including ties at the goal.

## Read the campaign example

Under the example assumptions, a new landing page raises mean contribution by
about CAD 380 yet worsens the tenth percentile by about CAD 304. Fixed costs
hurt when traffic is low. The example assumes a constant relative conversion
improvement and uses expected conversions within each trial. It omits individual
purchase noise. Change the assumptions before using it for a decision.

## Model contract

- Draw independent states with the supplied random generator. Use immutable
  states and deterministic strategies. Put all shared shocks in the draw.
- Higher scores are better. Deduct costs in the strategy. Use finite numbers.
- p10 and p90 use nearest ranks. Mean lift is the average paired difference.
  Lift standard error measures Monte Carlo noise in that difference under
  independent trials. It excludes errors in the model and its inputs.
- Results depend on assumptions. Keep the seed, Python version and model
  together for replay. Storage grows with runs times strategies.

## Licensing and contributions

Code is under [MPL-2.0](LICENSE). See [commercial terms and branding](docs/LICENSING.md)
and [contribution policy](CONTRIBUTING.md). External code intake is closed
pending contributor agreement review.

## People

[Simulate populations](docs/populations.md) with individual preferences, peer relationships, memory and scarce capacity. Try `node core/cli.mjs run examples/commuters.json --summary`.

## Describe a scenario

In the editor, choose **Describe**. Try a sample without a key, copy a prompt into
your preferred assistant and paste its JSON, or start `python3 builder/launch.py`
for direct OpenAI drafting. Only Generate sends a description and the model format
to OpenAI using a one-use key. Provider billing and data policies apply.
The draft must pass the restricted formula parser and size limits. Inspect every
assumption and rule before replacing your Advanced draft. Loading does not run it.
The checks cannot validate whether the model is realistic.

For other providers use `await draftModel(description, generate)` from
`core/index.mjs`. Supply a trusted async callback that maps a prompt to JSON
text in the [draft format](examples/draft.json). Keep credentials in your own
backend. Review the returned assumptions and pass the model to `execute` when
ready. Drafting currently targets only numeric v1 models.
