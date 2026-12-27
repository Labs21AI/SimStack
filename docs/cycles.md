# Can a downturn reverse without an external shock?

In the offline builder, open **Economy → Business cycles**. Select **Peak**,
**Low** and **Recovered** to trace the first episode. Inspect a mill's stock,
hiring and credit. Switch episodes to see an incomplete recovery. Presets
reset all settings to the reference before changing one parameter.

This is a separate quarterly experiment sharing the company explorer's ledger.
Edits to the daily Harbour district example do not change these firms.

## What happened in the reference run?

| Quarter | Output | Sales | Closing stock | Unemployed | Benefits paid |
| --- | ---: | ---: | ---: | ---: | ---: |
| 9 | 378 | 305 | 114 | 22 | $935 |
| 12 | 277 | 264 | 247 | 123 | $5,227 |
| 14 | 209 | 287 | 147 | 191 | $8,117 |
| 16 | 271 | 323 | 0 | 129 | $3,455 |
| 18 | 383 | 338 | 45 | 17 | $722 |
| 19 | 387 | 305 | 127 | 13 | $552 |

Firms initially overshoot sales, build stock and cut payroll. Q14 sales
exceed production by 78 units, depleting inventory. Wage income, savings,
transfers and dividends support purchases. The government runs out of cash
in Q15. Production recovers as firms rebuild inventories, with credit
financing payroll. Output falls again after Q19. By Q64 the second episode
has not met the full recovery test. The very regular late swings suggest
mechanical oscillation under these assumptions.

## Reproduce

From the repository root with Node 20 or later, run

```sh
node core/cli.mjs run examples/cycle.json --summary
node examples/cycle-study.mjs
```

Omit the summary flag for frames, corporate books and the journal. The
browser's **Export run** file can go back into the CLI. The journal's day
field indexes quarters here, with zero for opening balances. JS callers
can import runCycle and cycleEpisodes from core/index.mjs. For MCP, request
the cycle example, edit its model and call simstack_run.

## Measurement and sensitivity

Output is the number of units produced. The classifier runs only after
settlement. Start looking for a peak at Q5. At least two consecutive
declines must accumulate to 5% or more. Confirmation is the first quarter
that satisfies both tests. The low is the lowest value observed through
recovery or the end of the run. Two consecutive quarters at or above the
starting peak close an episode. Additional declines within an open episode
remain part of it. This is a simulation convention.

Each row changes one setting across the same 100 opening seeds (1–100).
Counts concern the first episode. Near includes full recoveries and requires
two consecutive quarters at or above 95% of the prior peak after confirmation.
Joint requires both production recovery quarters to also match or exceed
sales at the prior output peak. Mean production excludes Q1–4.

| Setting | No episode | Full | Still open | Near or full | Joint | Mean units |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Reference, 64 quarters | 0 | 59 | 41 | 100 | 18 | 295.8 |
| Immediate hiring | 0 | 100 | 0 | 100 | 3 | 306.6 |
| No inventory correction | 0 | 0 | 100 | 100 | 0 | 304.8 |
| Credit 25% | 1 | 0 | 99 | 0 | 0 | 225.5 |
| Credit 100% | 0 | 21 | 79 | 100 | 9 | 290.7 |
| Benefits 0% | 0 | 100 | 0 | 100 | 97 | 210.9 |
| Benefits 75% | 0 | 100 | 0 | 100 | 23 | 319.6 |
| Spending 95% | 100 | 0 | 0 | 0 | 0 | 398.2 |
| Reference, 160 quarters | 0 | 59 | 41 | 100 | 18 | 297.3 |

All 59 reference recoveries were followed by another contraction. Ten
reference paths repeated a nonconstant sequence of 2–12 quarters exactly
over their final 36 quarters. Extending the run to 160 quarters raised
that count to 17. Recovery counts alone can mislead when a policy changes
the initial peak. Removing benefits gives frequent recoveries from much
lower levels and sharply reduces average production. These are exploratory
settings, with no historical calibration or estimated real-world probabilities.

## Rules held fixed throughout each run

- Four mills start with $3,400 each, a forecast and hiring plan of 80,
  and 25–55 units in stock. Only opening stock uses randomness.
- A mill targets half a quarter of forecast sales as inventory. Its desired
  staff equals forecast sales plus 70% of the inventory gap, rounded and
  bounded to 0–100. Plans take one quarter by default. Each worker costs
  $85 and makes one unit. The forecast weights realized sales 35% and the
  previous forecast 65%. Unmet demand is lost.
- One bank lends existing cash against 60% of forecast revenue, less
  outstanding debt. It starts with $40,000. Firms borrow only to cover
  payroll, repay principal from available cash after sales and distribute
  cash above $3,400. There is no interest, default or deposit creation.
- Government starts with $20,000, taxes payroll at 15%, pays up to 50%
  of wages per unemployed worker and rebates prior balances above $20,000
  subject to cash remaining after benefits.
- A pooled household sector starts with $40,000. It spends 85% of current
  net pay, transfers and previous dividends plus 10% of prior savings.
  Units cost $100. Demand is shared across stocked mills with fixed ordering
  for indivisible remainders. Mills also draw bank funds in fixed order.
- The ledger checks financial balances, including loan counterparties and
  dividends. Stock is reconciled physically and has no book valuation.
  Wages are expensed immediately. Prices, wages, productivity and workforce
  are fixed. Output and employment therefore move together by construction.
