# Shared capacity experiments

Import runFeedback from core/index.mjs and pass the contents of examples/shared-capacity.json. Each actor adds jobs to its queue. Actors share one capacity pool in proportion to their outstanding jobs. Unfinished jobs carry forward and incur the actor's penalty every tick including the last. There is no extra terminal charge.

The next period loses a percentage of outstanding jobs to coordination overhead, capped at half of installed capacity. Recovery offsets that loss each tick. Set wear to zero to remove this feedback while retaining the queues. Tick numbers start at zero. The mechanics are illustrative assumptions.

## Irreversible commitments

Run `node examples/commitments.mjs` to compare no expansion with each possible construction start. This is an illustrative counterfactual using a known demand path. It gives the decision maker perfect information.

The optional project pays price in full at start. During delay ticks it reduces available service by disruption units. Then installed capacity permanently increases by units. Construction does not cancel accumulated damage. No cash is refunded if the work finishes after the scoring window.

## Treasury and competition

Run `node examples/competition.mjs` to compare proportional allocation and a pay-as-bid auction. Set allocation to "auction" and supply a budget, bid and ceiling per actor. Each rule-based bidder pursues service for its own queue, raising its offer one credit per tick with unfinished work and easing it after clearing. Bids are capped by the actor's ceiling. Buyers pay their offer only on actual service. Credits never replenish. Higher bids go first and tied requests split available service proportionally.

Payments are transfers to the treasury. Social cost counts waiting and construction only. A bidder can improve its own service while making total waiting worse. Bid rules are heuristics with separate memories and budgets. They do not establish strategic equilibrium.

## Historical stress windows

Run `node examples/history/episodes.mjs` or append `--json` for frames. Replay twelve months starting September 2008, January 2016 and March 2020. Inputs use the [four activity series](history.md) and [four manufacturing series](replication.md) from earlier studies. The projections use the last twelve observed months through t−4, aligned by calendar month. Normalize each series to 25 jobs at its prior mean. Monetary values and output indexes proxy hypothetical requests. Revisions, prices and supply constraints can affect these series.

Both planners decide once. Hold (0) or pay 200 for 20 additional units after two ticks of five units of disruption (1). Both use the same forecast. The simple rule ignores wear while the feedback planner models 20% wear. Both decisions settle against the same realized inputs under modeled wear. Saved is the difference in costs. Regret compares with the better option in hindsight.

The policies agreed in all six comparisons. Both built ahead of the March 2020 activity window, costing 200 more than holding. The objective prices unfinished work and construction. Idle capacity is reported separately without a penalty. These windows replay the historical activity shock. They cannot reconstruct its causes or measure actual policy savings.

## Next evaluation protocol

Use 1,250 fresh synthetic demand paths per condition, with the same paths across four levels. Start with immediate capacity (one tick of delay, no disruption), then add construction disruption and delay, then wear, then competition. Choose hold or build. Fit equal-sized tree ensembles on separate synthetic paths with and without forecast simulation costs. The primary score is the relative reduction in total held-out cost against the unaided ensemble within each level. Also report the unlearned simulator decision, a training-selected constant action, and choice changes. Test robustness to shifted demand and mechanism mismatch. No training on historical window outcomes. These tests measure utility in constructed worlds only.

## Results and reproduction

Run `python examples/decision-study.py` from the repository root with Node 20+, NumPy and scikit-learn installed. The recorded run used Python 3.12, NumPy 2.3.5 and scikit-learn 1.8.0. Append `--rows` to inspect decisions and losses (0 holds, 1 builds). See [machine-readable results](../examples/decision-results.json). The optional study does not add dependencies to the JS runtime.

Each condition fits two separate 64-tree ExtraTrees regressors on 1,500 cases and tests on 1,250 fresh cases. Both predict the difference between holding and building over eight ticks. Both see the same initial parameters, projected arrivals and aggregate demand features. The assisted model also sees projected costs from running both actions on the forecast. These features require extra computation. Neither model sees the realized shocks before acting. The standalone planner picks the lower simulated cost. The constant policy takes the better action on average in training.

| Condition | Changes out of 1,250 | Lower cost | Higher cost | Savings | Shifted savings |
| --- | ---: | ---: | ---: | ---: | ---: |
| One-tick build | 39 | 22 | 16 | +0.94% | +0.10% |
| Longer delay and disruption | 41 | 21 | 20 | +0.21% | +0.49% |
| Add wear | 29 | 12 | 17 | −0.15% | +0.03% |
| Add competing bidders | 12 | 7 | 5 | +0.01% | +0.03% |

A changed decision can tie on cost. Across all conditions the assisted model reduced total modeled cost from 3,313,613 to 3,310,165, or 0.10%. The paired 95% bootstrap range was −0.15% to +0.37%. Shifted savings were 0.15% (−0.03% to +0.34%). The pooled ratio weights costlier conditions more. Resampling draws 1,250 paths with replacement 2,000 times, keeping all four conditions together. It holds trained models fixed.

Training and test share a synthetic generator with different seeds. Realized arrivals include common and individual noise. The shifted run reuses decisions but adds a 35% upward or downward shock from tick two, halves wear and adds one construction tick. These are internal machine-learning experiments. The benchmark does not evaluate a language model, equal compute, or independently observed business decisions. More complexity did not produce a reliable gain. Future studies should include more than two feasible actions and measure how often a forecast changes the optimal choice.
