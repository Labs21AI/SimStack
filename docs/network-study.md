# Can a housing boom turn into a credit crisis?

Yes in this synthetic model. The same mechanisms often shut down the whole economy. They need better recovery dynamics before historical comparisons are credible.

Run from the project root with Node 20 or newer.

    node examples/network-study.mjs
    node examples/network-study.mjs --json > paired-results.json

The JSON rows correspond in order to the seeds array. Every variant reruns the same opening books and factory inventories. For the interactive version use Economy → Financial network and switch the comparison at any quarter. Export saves the primary run. Use diagnoseNetwork(run) from core/index.mjs to score a completed run without changing it.

## Diagnostic

A local housing peak must be at least 108 (20% above the opening 90). In the next eight quarters before any higher price, require a 20% drawdown, mortgage defaults with losses, a new direct bank failure with mortgage losses at or after the first loss, and credit capacity below its peak-quarter level and at most 65% at or after that failure. Output must be at least 10% below peak-quarter production once these conditions are met and within four quarters of the credit threshold. Drawdown and losses can occur in either order. The first qualifying episode counts once per simulation. Secondary failures count only later waves of the same quarter. They are optional.

The thresholds are synthetic reporting choices. They never enter the simulation. A timing match alone cannot identify the cause. Short horizons may miss late episodes.

## Paired results

We explored seeds 1–40 and chose seed 7 for the walkthrough. The following counts use fresh seeds 101–200, 64 quarters each, with one change per row relative to examples/network.json. Each column counts runs out of 100, including events outside the qualifying episode.

| Change | Full sequence | Any failure | Secondary wave | All banks fail | All firms close |
|---|---:|---:|---:|---:|---:|
| Baseline | 52 | 52 | 33 | 52 | 42 |
| Interbank claim 0 | 52 | 52 | 0 | 50 | 41 |
| Insulate payroll | 0 | 25 | 2 | 0 | 0 |
| Fixed rate 3% | 0 | 0 | 0 | 0 | 0 |
| Momentum 80% | 3 | 4 | 2 | 3 | 3 |
| Momentum 84% | 100 | 100 | 56 | 100 | 98 |
| Replace lost funding subject to solvency | 13 | 13 | 5 | 13 | 6 |
| Capital 14 | 15 | 15 | 8 | 14 | 10 |
| No forced sale pressure | 1 | 2 | 1 | 1 | 0 |
| Loan to value 80% | 0 | 0 | 0 | 0 | 0 |
| No premises rent | 28 | 28 | 14 | 27 | 0 |

Removing interbank claims leaves the exact same 52 qualifying seeds and reduces final bank failures in only two runs. Direct contagion changes timing but common housing exposure and payroll feedback suffice here. Protecting payroll also changes employment and future defaults. It measures the entire feedback loop. The rate rule and price momentum are particularly influential. These are conditional model outcomes with a narrow range of starting states, not population probabilities or estimates of policy effectiveness.

## Historical perspective

[Federal Reserve History](https://www.federalreservehistory.org/essays/great-recession-of-200709) reports a roughly 30% decline in US home prices over about three years and a 4.3% peak-to-trough real GDP decline using 2013 data. Seed 7 goes from a home index near 121 in Q16 to 80 in Q20. Production falls from 400 to 277 units, then reaches zero in Q30. Factory units are not GDP. The [model](network.md) needs refinancing, loan transfers, replacement firms and competition among surviving lenders before it can test organic recovery from systemic distress.
