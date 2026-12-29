# Compare alternate futures

Open **Timelines** in the local builder. Each card tracks one timeline. Drag the shared slider to compare the same moment, or change the outcome to inspect another quantity. The first difference refers to the selected outcome only. The final delta is the alternative minus the baseline. A positive delta means more units, which may or may not be desirable.

To start with your own graph, save your rule edits in World graph, run it, move the slider back from the final step and choose **Branch here**. Select the rule setting to change and enter a new value. A new timeline starts as a copy of the baseline with an unchanged first rule. Add up to six changes per alternative. Compare timelines before exporting. Import reruns the saved configuration locally, ignoring saved results.

## Example

In [the water experiment](../examples/timelines.json), four steps are shared. Conservation reduces the town allocation from seven to four units starting at step five. Orchard upgrades includes that change, reduces the reservoir threshold for irrigation from 30 to 15, and raises fruit per productive step from three to four.

| Timeline | Final fruit | Difference | First different step |
|---|---:|---:|---:|
| Baseline | 24 | 0 | None |
| Water conservation | 27 | +3 | 10 |
| Orchard upgrades | 41 | +17 | 5 |

Switch to town water to check the cost to the town. These illustrative assumptions are editable.

## Runtime

    node core/cli.mjs compare examples/timelines.json --summary
    node core/cli.mjs run examples/timelines.json > comparison.json
    node core/cli.mjs compare comparison.json --summary

Use runTimelines(spec) from core/index.mjs or request timelines over MCP and pass the model to simstack_compare. A timelines-1 spec contains a graph-1 graph, fork, metric (entityID.attribute) and one to three named branches. Each change has a zero-based rule index, field and integer value. Use amount or minimum on any rule, or target and memory for existing goals. Graph validation still applies. The editor numbers rules from one. Use timelineFields(graph) to enumerate editable settings.

The graph runs once. A fork of zero uses the opening state. A fork of k copies the closing quantities at k and resumes at k + 1 with each controller's previous opening balance, forecast and actual delivery. Only numeric rule settings change. No alternative modifies the baseline or another alternative. Returned paths include step zero. Results are deterministic conditional scenarios. They do not assign odds or imply a real-world causal relationship. Specialized models outside World graph have separate runtimes.

## Which changes mattered?

Select **Orchard upgrades** in the alternative editor and click **Rank changes**. The ranking uses the selected outcome at the slider's current step. Drag back to the fork and every contribution becomes zero. Change the tracked outcome to see whether the same settings matter elsewhere. Export ranking saves the model, branch index and analysis. Import the file as a comparison to recompute it.

| Orchard setting | Effect alone | Effect when added last | Share of the 17 extra fruit |
|---|---:|---:|---:|
| Fruit per productive step, 3 to 4 | +5 | +8 | +6⅓ |
| Town allocation, 7 to 4 | +3 | +8 | +5⅓ |
| Irrigation threshold, 30 to 15 | +3 | +8 | +5⅓ |

The individual effects sum to 11. The remaining six come from interactions, including three from combining the two water changes and one from the three-way interaction. Shares already include those six units. Each effect is relative to this baseline and the specific size of each change. Raising a production assumption directly can raise the modeled output. It does not establish that a real intervention could achieve that yield.

The combined changes also reduce town water from 80 to 60. To test a compromise, remove just the town allocation change from Orchard upgrades. The model then ends with 33 fruit and 75 town water. Check all outcomes that matter before choosing a scenario.

### Calculation and replay

    node core/cli.mjs explain examples/timelines.json --branch 1 --step 12

In JavaScript call timelineDrivers(spec, branchIndex) once. The returned function accepts a step and defaults to the final step. MCP exposes simstack_explain with model, branch and step. The index starts at zero for the first alternative. Set step zero for opening values.

For n edits, the engine evaluates all 2^n subsets using the same checkpoint. Alone compares one edit to baseline. Last compares the complete set to the same set without that edit. For each subset, subtract the effects of all proper subsets to isolate its interaction. Divide each interaction equally among its participating edits. This gives the exact Shapley allocation, equivalent to averaging each marginal effect over all orders. The signed shares sum to the outcome difference before display rounding. Ranking uses absolute share, so strong negative contributions remain visible. Highest and lowest report one combination per extreme among the tested values only.

Up to six edits produce at most 64 combinations. For large graphs the synchronous runtime checks the work estimate (remaining steps × nonempty subsets × (attribute count × (1 + goal count) + rule count)). Above three million, reduce the number of edits or shorten the remaining horizon. No sampling is substituted.
