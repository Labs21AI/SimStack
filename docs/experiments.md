# Compare decisions with paired trials

Open the builder, choose **Experiments**, select **Staffing & pricing example**
and press **Compare**. Expand **Model assumptions and rules** before interpreting
the results. From Advanced you can also select your current numeric model.
Choose starting values that your rules actually use before overwriting them.

## Replay or extend a run

From the repository root with Node 20+ you can save a full report and then
replay it. A builder export works as the input to the second command too.

```sh
node core/cli.mjs experiment examples/staffing.json > report.json
node core/cli.mjs experiment report.json --summary
```

To try a different price grid, save this as an .mjs file in the repository root.

```js
import { readFileSync } from "node:fs";
import { experiment } from "./core/index.mjs";

const spec = JSON.parse(readFileSync("examples/staffing.json", "utf8"));
spec.axes.find(axis => axis.state === "price").values = [52, 54, 56, 58];
const report = experiment(spec);
console.table(report.ranked.map(({ point, mean }) => ({ ...point, mean })));
console.log(report.check);
```

The full report includes the input under `spec`. Replay recomputes the results.
Keep the code revision with your report for reproducibility.

## What the example assumes

Each day, demand starts with a continuous uniform draw from 22 to 46 requests.
Each dollar above $45 removes 0.9 requests and a lower price adds demand.
Demand stops at zero. Each worker costs $175 per day and handles up to ten
requests. Each completed request costs another $8. Fractional requests count
and excess demand expires daily. The metric called profit is 30 days of
contribution before other costs. These assumptions are illustrative.

## Reading the report

- **ranked** sorts by mean final metric over the tested combinations. Maximize
  counts outcomes at or above the goal. Minimize counts those at or below it.
  The goal never changes the ranking. P10 and P90 are nearest-rank percentiles.
- **sensitivity** measures the spread between highest and lowest mean for
  each input while others stay at baseline. The chosen ranges matter and
  this measure misses interactions. The full grid includes joint changes.
- **check** compares the selected choice with the original settings using
  the next batch of trial indices. Positive improvement means better in
  either direction. The standard error is the sample standard deviation
  of paired improvements divided by the square root of the trial count.
  This measures simulation noise. Errors in assumptions remain unmeasured.

Each combination starts the same random stream for a given trial index.
Conditional draws can break alignment within a trial. Streams restart each
trial, so ordinary single-model runs can give different samples. If you use
check results to refine the grid, change the seed for a fresh evaluation.

Use one to three distinct states and one to twenty finite values per state.
Each original value is included automatically and duplicates collapse.
The runtime limits the grid to 125 combinations and budgets eight million
updates, counting the two additional check batches. Use at least two trials.
