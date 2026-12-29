# Historical decisions

The primary question is whether simulations reduce capacity mismatch on held-out months. This is a retrospective policy replay. The observations are real activity proxies. Capacity, costs and alternative decisions are modeled.

## Protocol fixed before running the four series

Use unadjusted monthly US air passenger boardings, restaurant sales, housing starts and electric power production. Warm up on 2005–14, choose one simple policy per series on 2015–18 and score 2019–25, including disruptions. No domain-specific tuning. Give all policies the same history through month t−4. Use subsequent observed months as they become available. Revisions to historical data remain a limitation.

Choose capacity before observing the month. Charge 3 per unit short and 1 per unit spare. Compare the sum of costs to the lowest-cost simple policy from the selection period. Report all alternatives and the equal-weight mean of domain percentage savings. Zero reference cost means the relative score is undefined.

- Last available observation
- Same month last year
- Same month last year scaled by the latest available three-month year-over-year ratio, clipped to 0.5–2
- That trend estimate plus 5%

SimStack runs a planner through runAgents. For each target it replays the last 60 known multiplicative forecast errors around the trend estimate, choosing the quantity with the lowest average modeled loss. This one-period calculation is equivalent to an empirical quantile decision. It cannot establish that a complex simulator is necessary.

Use replayHistory with a replay-1 object containing values, start (first selection index), split (first test index), and penalty. Indices start at zero. The CLI and simstack_run accept the same object.
