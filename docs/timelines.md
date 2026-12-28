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
