# Historical decisions

The primary question is whether simulations reduce capacity mismatch on held-out months. This is a retrospective policy replay. The observations are real activity proxies. Capacity, costs and alternative decisions are modeled.

## Protocol fixed before running the four series

Use unadjusted monthly US air passenger boardings, restaurant sales, housing starts and electric power production. Warm up on 2005–14, choose one simple policy per series on January 2015 through September 2018 (exclude the three unavailable months) and score 2019–25, including disruptions. No domain-specific tuning. Give all policies the same history through month t−4. Use subsequent observed months as they become available. Revisions to historical data remain a limitation.

Choose capacity before observing the month. Charge 3 per unit short and 1 per unit spare. Compare the sum of costs to the lowest-cost simple policy from the selection period. Report all alternatives and the equal-weight mean of domain percentage savings. Zero reference cost means the relative score is undefined.

- Last available observation
- Same month last year
- Same month last year scaled by the latest available three-month year-over-year ratio, clipped to 0.5–2
- That trend estimate plus 5%

SimStack runs a planner through runAgents. For each target it replays the last 60 known multiplicative forecast errors around the trend estimate, choosing the quantity with the lowest average modeled loss. This one-period calculation is equivalent to an empirical quantile decision. It cannot establish that a complex simulator is necessary.

Use replayHistory with a replay-1 object containing values, start (first selection index), split (first test index), and penalty. Indices start at zero. The CLI and simstack_run accept the same object.

## Frozen inputs and replication

Run `node examples/history/run.mjs` for costs by plan or append `--json` for all observed values, decisions and losses. For one domain try `node core/cli.mjs run examples/history/ENPLANE.json --summary`. Each values array runs monthly from January 2005 through December 2025 inclusive. Do not pool raw costs across units.

| Activity | Original producer via FRED | Units |
| --- | --- | --- |
| Scheduled US carrier passenger boardings | [Bureau of Transportation Statistics](https://fred.stlouisfed.org/data/ENPLANE) | Thousands |
| Restaurants and other eating places | [US Census Bureau](https://fred.stlouisfed.org/data/MRTSSM7225USN) | Millions of current dollars |
| Private housing starts | [Census Bureau and HUD](https://fred.stlouisfed.org/data/HOUSTNSA) | Thousands of units |
| Power generation, transmission and distribution | [Federal Reserve Board](https://fred.stlouisfed.org/data/IPG2211N) | Production index, 2022 = 100 |

Source snapshot retrieved December 29, 2026. Each fixture records the source update date. These are revised national aggregates, not original publication vintages. Sales reflect prices as well as volumes. Observed production may already reflect supply constraints. The replay assumes decisions do not affect the recorded activity.

## Sensitivity and uncertainty

Run `node examples/history/run.mjs --audit`. Positive scores indicate lower modeled cost. For 2019–25 the equal-weight score is +3.20%. Air travel scores −1.48%, restaurants +2.24%, housing −1.34% and power +13.39%. Removing power leaves −0.19%.

Resample seven complete test years with replacement 2,000 times (seed 2026), keeping policies and all four domains together. The middle 95% ranges from −2.44% to +8.61%. This descriptive range conditions on the fitted plans and lacks information about cross-year dependence. Seven annual blocks provide limited evidence. Removing a year drops its costs only and leaves later learning intact.

Changing the shortage penalty reruns both baseline selection and the planner. Mean savings at penalties 1, 2, 3 and 5 are −12.76%, −0.66%, +3.20% and +1.72%. The primary comparison remains 3. These results do not support a general improvement claim.

## Exploratory follow-up with capacity limits

`node examples/history/run.mjs --ramps` compares three policies on the same historical inputs. Start with activity one year before the first test month. Each month, hold or change capacity by one fixed increment (5% of initial capacity, floored at zero). Replan after applying the first decision. There is no terminal value.

- Greedy picks the cheapest immediate action over 60 historical scenarios.
- Point plans three months ahead with a single trend forecast.
- Lookahead compares up to 27 three-month action sequences over the same 60 scenarios. Each scenario replays a contiguous block of historical forecast errors ending by the information cutoff. The three forecasts share the latest known growth ratio.

The holdout was already inspected during the primary experiment. This second test is exploratory. Lookahead saves 8.44% against greedy (paired-year range −0.44% to +15.96%) and 2.81% against point (−2.16% to +5.65%). At 2.5% and 10% increments, savings against greedy remain positive (+9.19% and +3.01%) while savings against point turn negative (−2.65% and −1.03%). Longer planning is more promising here than adding forecast scenarios alone.

## Explore in the builder

Open Timelines → Historical evidence. The offline report uses the four frozen fixtures independently of the currently edited simulation. Choose a comparator, adjust the cost per shortage and, for the planning comparisons, set the monthly capacity change. A positive bar means lower cost. Export evidence saves the inputs, policy decisions, monthly losses and paired summaries as JSON.

| Activity | Monthly vs selected rule | Three months vs greedy | Three months vs point |
| --- | ---: | ---: | ---: |
| Air travel | −1.48% | +10.28% | +1.98% |
| Restaurants | +2.24% | +0.20% | −1.90% |
| Housing | −1.34% | +2.15% | +3.80% |
| Electric power | +13.39% | +21.12% | +7.34% |
| Equal-weight mean | +3.20% | +8.44% | +2.81% |

The first column has unconstrained monthly choices. The other two have 5% steps. All use the 3:1 cost assumption. The tests evaluate algorithms on historical proxies and do not measure an LLM or realized business savings.
