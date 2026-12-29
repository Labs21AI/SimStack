# Decision experiments

In Timelines, select an alternative and open **Find the best settings**. Each changed field spans its baseline and proposed values in equal intervals, rounded to integers. The result optimizes the final metric over that grid only. An optional limit checks a second metric at the last step. No settings change until you apply the result.

For JavaScript, import optimizeTimeline from core/index.mjs. For the CLI, save the following object as JSON with timeline replaced by the contents of examples/timelines.json and run `node core/cli.mjs run search.json --summary`. MCP simstack_run accepts the same model.

```js
const search = { version: "search-1", timeline, branch: 1, direction: "max",
  divisions: 1, guard: { metric: "town.water", test: "atLeast", limit: 75 } }
```

Branches are zero-based. The orchard example yields 33 fruit with 75 town water, up from 24 fruit. The unconstrained alternative yields 41 fruit.

## Paired futures

Open **Test uncertain starting conditions** in Timelines. The sampleFutures API takes
`{version:"futures-1", timeline, branch:1, input:"lake.water", min:80, max:160, trials:2000, seed:42}`.
Each seeded draw changes one opening attribute for both paths. Identical starts reuse the same deterministic result. Percentiles use nearest ranks of the paired final differences, weighted by draw count. Higher can be undesirable for costs. These frequencies describe the chosen uniform range only.

## Long runs

In World graph, save a checkpoint and resume it on the same graph. In JS use
`runPersistent({version:"persistent-1", graph, steps:1000, checkpoint})`,
omitting checkpoint to start. The additional steps override the preview horizon. The runner retains batches of at most 64 frames. Its JSON interface accepts up to 128 entities and 256 rules, subject to a workload cap. The editor retains its usual 32-entity limit. The limited count covers this segment. Load trusted files only. Structural checks and an exact serialized graph match do not authenticate a checkpoint.

## Historical calibration

In World graph, choose **Check against historical data**. The JS equivalent is
`calibrateGraph({version:"calibration-1", graph:timeline.graph, rule:0, metric:"town.water", observations:[6,12,18,24,30,36], holdout:2, min:1, max:10})`.
This synthetic example selects 6 on steps 1–4. The final two steps have zero mean absolute error versus 9 for repeating 24. Change the final two observations to 24 and the baseline wins instead. Training ties favor the smallest amount. Use evenly spaced observations and an opening state known before step 1. Repeated tuning on the test period invalidates its independence. A good fit on one series cannot establish general accuracy.

## Autopilot

In Timelines, open **Autopilot**. Each decision evaluates baseline and all alternatives from the same current state through the next interval. The selected rules replace the previous choice for that interval. State and controller memory carry forward. The local planner picks the best projected value, favoring earlier options in a tie. This greedy policy can lose to a fixed choice. The report includes every menu, chosen path and fixed comparison.

```js
const spec = {version:"autopilot-1", timeline, rounds:2, direction:"max"}
const local = runAutopilot(spec)
const external = await runDecisionAgent(spec, async menu => {
  // Replace this example with your provider adapter.
  return {choice:0, reason:"Keep baseline"}
})
```

The local builder launched with `python builder/launch.py` offers optional OpenAI decisions. Each interval sends the metric, step numbers, current value, option names, edits and projections. Avoid sensitive data. Up to eight requests can incur charges. Invalid choices or provider errors stop the run. Decisions apply only to simulated rules. Exported choices record what happened even if the provider would answer differently next time.

All five model types support offline CLI run and MCP simstack_run. External decisions require the JS callback or local builder. Use the recorded decisions to inspect external behavior. Running the config alone uses the local planner.

### Try a decision that changes

Run `node core/cli.mjs run examples/workshop-autopilot.json --summary`. The workshop has three stock units and two shifts. A full batch uses two units to produce three parts. A small batch uses one to produce two. The planner chooses a full batch, then a small one, producing five parts. Always running full batches gives three, while always running small batches gives four. This constructed example demonstrates switching, without implying a general advantage.
