# Replication protocol

Run `node examples/history/panel.mjs` to apply the [previous experiment](history.md) without changing its rules. Each output lists the series IDs in the same order as the individual effects. Multiply relative savings by 100 for percentages.

Expansion series via FRED, monthly nominal US dollars in millions, unadjusted, January 2005 through December 2025.

- US Census Bureau sales at [grocery stores](https://fred.stlouisfed.org/series/MRTSSM4451USN) and [gasoline stations](https://fred.stlouisfed.org/series/MRTSSM447USN).
- Census Bureau and BEA customs imports from [Canada](https://fred.stlouisfed.org/series/IMPCA), [Mexico](https://fred.stlouisfed.org/series/IMPMX) and [Japan](https://fred.stlouisfed.org/series/IMPJP). These share a US reporting economy. Price changes and exchange rates can move values independently of physical volumes.

## Reserved evaluation

Before reading the validation observations, reserve the first four complete positive monthly industrial production series from IPG311N, IPG322N, IPG325N, IPG331N, IPG333N, IPG326N, in order. Publish exclusions. Keep January 2019 through December 2025 for scoring, t−4 information cutoff, 3:1 shortage cost, 5% capacity increment and three-month horizon. Primary endpoint is equal-weight cost savings over the one-step scenario planner. Require a positive lower bound on the paired-year 95% resampling range to call the result robust in this panel. Report three-month single-forecast and unrestricted monthly comparisons as secondary. These are new series from the same years, so common shocks remain.

## Does the horizon matter?

Run `node examples/history/horizons.mjs`. Hold scenarios and action size fixed. Each plan chooses one action sequence across all scenarios, implements its first step, then replans. The control resets capacity to its initial level each month, removing carryover. No horizon can improve that separable objective. Its tie is a correctness check.

| Savings over one month | Two months | Three months |
| --- | ---: | ---: |
| Original four, linked | 8.17% | 8.44% |
| Expansion five, linked | 2.86% | −0.06% |
| Reset, both groups | 0% | 0% |

Expansion mean monthly savings against selected simple rules were −2.23%. Three-month scenario planning saved −2.37% against the three-month single forecast. These results motivate testing a shorter horizon. Two months is exploratory and does not replace the frozen primary endpoint.

## Trace delayed effects

`node examples/history/cascade.mjs` sends an extra ten units through a synthetic five-link fulfillment chain. Without reserves the first delivery difference is on tick five. With fifty units in store the difference moves to tick six. Each transfer can only use inventory available at the start of its tick.

Use traceAllocation in core/cascade.mjs with a graph, entity ID, attribute, pair of opening quantities and outcome. The result separates shortest rule distance, first changed tick and actual differences. Distance is structural. Shared constraints, cycles and inactive edges can alter when or whether a difference appears. This demonstration verifies mechanics only.

## AI decision pilot

Generate the two tasks with `node examples/history/agent.mjs plain` and `node examples/history/agent.mjs assisted`. Both use anonymized monthly point, median and 75th percentile forecasts. The assisted arm also sees the three lowest expected-cost action sequences out of 27 over 60 forecast paths. Cases start at zero-based month indices 181 + 3i and 222 + 3i in series order i. Capacity starts at 100% of the year-earlier observation. Each step adds five, holds, or subtracts five before settlement. All three decisions are committed up front.

Reproduce the recorded pilot with `node examples/history/agent.mjs score examples/history/pilot.json`. The coding assistant selected plain sequences before viewing the rankings, then adopted every top-ranked sequence before scoring. This was a single shared context, with the model already familiar with the study. Four decisions changed. One improved, three worsened, and fourteen tied. Aggregate normalized cost declined from 1511.01 to 1486.01 (1.65%). The assisted arm exactly matched the mechanical planner. One large gain outweighed three losses. No independent model comparison or equal-compute claim is justified.

For independent calls, use compareAgents(series, decide) in core/agent-benchmark.mjs. Supply a callback that returns a three-letter plan. Give each request a fresh context with identical instructions, model and output limit. Keep a separate log of input tokens, fees and inference settings. Assisted inputs are longer. The harness alternates arm order, rejects invalid actions, withholds outcomes and returns both answer arrays for replay. No provider credentials are required for offline scoring.

## Reserved result

Run `node examples/history/validation.mjs`. All first four eligible series qualified. No exclusions or substitutions. The monthly unadjusted Federal Reserve Board production indexes (2022 = 100) are [food](https://fred.stlouisfed.org/series/IPG311N), [paper](https://fred.stlouisfed.org/series/IPG322N), [chemicals](https://fred.stlouisfed.org/series/IPG325N) and [primary metals](https://fred.stlouisfed.org/series/IPG331N). The fixtures retain source dates and span January 2005 through December 2025.

**The primary test failed.** Mean savings were −1.28%, with a paired-year range of −2.79% to 0.00%. In 333 of 336 sector-months the three-month and one-month planners selected exactly the same capacity. In primary metals in March, April and May 2021, the longer plan chose one increment less while both plans were already below observed production. Each month added 14.99 modeled cost units. The three other sectors tied.

| Panel | Three months vs one month | Three months vs single forecast | Monthly vs selected rule |
| --- | ---: | ---: | ---: |
| Original four | +8.44% | +2.81% | +3.20% |
| Expansion five | −0.06% | −2.37% | −2.23% |
| Reserved four | −1.28% | −4.41% | −0.16% |

The 13 series are distinct activity proxies with shared time periods. This is an internal replication across datasets, with no independent reviewer or untouched future period. The policies do not change actual production. The results suggest measuring how often a planning tool changes decisions before claiming value from its additional work.
