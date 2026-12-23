# SimStack

An open-source simulation framework for AI agents and humans to explore possible futures, evaluate decisions and optimize outcomes.

Compare decisions under the same uncertain conditions. SimStack samples a state
once per trial and scores every strategy against it. A lucky draw for one strategy
is a lucky draw for its competitors too.

Development preview · Python 3.10+ · no runtime dependencies

## Visual builder

[Open the builder guide](builder/README.md) or download [SimStack.html](builder/SimStack.html)
and open it in a browser. Connect sources, routes and destinations and replay the flow.
Switch to Social reach to combine platforms or Advanced to build custom rules.
Export your model for replay in the editor or the standalone JavaScript runtime.
The optional Python launcher adds an AI report. Simulations work offline.

## Run from the repository root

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
