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
