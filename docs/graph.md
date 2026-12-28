# Entity graphs

A graph-1 model describes a system in JSON. Start with [water distribution](../examples/water.json) or [audience growth](../examples/attention.json). Both are synthetic teaching examples.

    node core/cli.mjs validate examples/water.json
    node core/cli.mjs run examples/water.json > water-run.json
    node core/cli.mjs run water-run.json --summary

Use runGraph(config) and validateGraph(config) from core/index.mjs, or request water or attention through simstack_example and submit the edited model to simstack_run over MCP.

## Model contract

- steps runs from 1 to 365. The model has 1–32 entities and up to 96 rules.
- Each entity has a unique id, a display name of 1–48 characters, integer x and y positions from 0 to 100, and up to eight named attributes. Initial quantities range from 0 to 10 million. IDs and attribute keys start with an ASCII letter, followed by letters, digits or underscores, up to 32 characters. Object prototype names are reserved.
- Each rule reads the watch attribute of from at the start of the step. When it reaches minimum (0–1 billion), increase creates units at to, decrease consumes units at to, and transfer moves the same attribute from one entity to another. Amount is an integer from 0 to 100,000. A minimum of zero is always active.
- An optional [goal](adaptive-agents.md) on a rule makes its amount a maximum. An agent adjusts its request to approach a target using recent outcomes.
- Rules run in list order when competing for a quantity. Debits cannot exceed the unreserved opening balance. Transfers and increases become spendable next step. Cycles can model feedback without instant recirculation. Coordinates never influence simulation.
- Each frame contains closing state and one event per rule, in input order. An active event below its requested amount (after any goal adjustment) counts toward ends.limited. Run exports include the original config for replay.

In the water example, the town takes up to seven units per step. The orchard receives five while the reservoir opens with at least 30. It produces three fruit and consumes five water whenever it opens with five water. After 12 steps, the town has 80 water and the orchard has produced 24 fruit. Production and consumption are independent rules. For coupled production requiring several inputs, this version does not provide atomic recipes.

The engine is deterministic. No code is evaluated from a model. It provides neither physical units nor calibration. Use a consistent unit for each transferred attribute.

## Visual editor

Open builder/SimStack.html locally and choose **World graph**. Select Water or Audience, or start blank. Drag entities or move a focused entity with the arrow keys. If two overlap, use the entity selector. Select a source, press Connect and choose a destination. Save the rule. Self-directed increases and decreases appear in the rule list. Transfers require a shared attribute. Save entity changes before switching selections. Remove dependent rules before deleting an attribute.

Run the simulation. Scrub from opening values to the final step and click an entity to inspect its history. Each chart has its own scale. The canvas shows the first two attributes and the history lists all of them. Export recomputes the saved model and downloads a JSON run. Import accepts a model or run and reads only the configuration. Undo restores up to 30 graph changes within a session. Reloading the page clears local edits.

## Design or revise a graph in chat

Choose Build with AI and ask for a World graph. For example, try “Model two islands sharing a ferry. Start with 80 passengers on one island and 20 on the other. Move up to six each way per hour for a day. Show the counts on both islands.” Give a time unit, quantities and any constraints that matter.

To revise the current graph, save edits and choose Edit with AI. This copies the saved model into a fresh chat draft locally and retains any pinned baseline. Run preview and pin the result. Ask for a change, inspect the proposed JSON and preview it again. Matching horizons, entity IDs and attribute keys enable a side-by-side comparison. Verify that the units still mean the same thing. Replace World graph model opens the proposed graph in the editor and replaces the previous one. Export first to keep a copy.

Direct chat requires the local launcher and your OpenAI key. Sending a message shares chat context, copied models, results and pinned baselines with the provider and may incur charges. The standalone HTML also supports copying the prompt and pasting an assistant's JSON reply. In either workflow SimStack checks the graph structure and computes previews locally. A structurally valid proposal can still have incorrect assumptions.
