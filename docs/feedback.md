# Shared capacity experiments

Import runFeedback from core/index.mjs and pass the contents of examples/shared-capacity.json. Each actor adds jobs to its queue. Actors share one capacity pool in proportion to their outstanding jobs. Unfinished jobs carry forward and incur the actor's penalty every tick including the last. There is no extra terminal charge.

The next period loses a percentage of outstanding jobs to coordination overhead, capped at half of installed capacity. Recovery offsets that loss each tick. Set wear to zero to remove this feedback while retaining the queues. Tick numbers start at zero. The mechanics are illustrative assumptions.

## Irreversible commitments

Run `node examples/commitments.mjs` to compare no expansion with each possible construction start. This is an illustrative counterfactual using a known demand path. It gives the decision maker perfect information.

The optional project pays price in full at start. During delay ticks it reduces available service by disruption units. Then installed capacity permanently increases by units. Construction does not cancel accumulated damage. No cash is refunded if the work finishes after the scoring window.

## Treasury and competition

Run `node examples/competition.mjs` to compare proportional allocation and a pay-as-bid auction. Set allocation to "auction" and supply a budget, bid and ceiling per actor. Each rule-based bidder pursues service for its own queue, raising its offer one credit per tick with unfinished work and easing it after clearing. Bids are capped by the actor's ceiling. Buyers pay their offer only on actual service. Credits never replenish. Higher bids go first and tied requests split available service proportionally.

Payments are transfers to the treasury. Social cost counts waiting and construction only. A bidder can improve its own service while making total waiting worse. Bid rules are heuristics with separate memories and budgets. They do not establish strategic equilibrium.
