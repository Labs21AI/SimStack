# Nested worlds

Choose **Nested worlds → Lower north pump** in the offline builder. Follow the last link, then open South island and Cove. Select the region names above the chart to return. All levels follow the same step. The dashed line shows the baseline. First difference jumps to the first step where the selected metric in the selected group changed.

## A delayed consequence

Two islands contain two utilities and four farming villages. In this synthetic example the northern utility reduces its pumping limit from 12 to 10. The two northern villages have first claim on its tank. Cove receives the remaining export capacity after local deliveries, plus a share from the southern plant.

| Outcome after 20 steps | Baseline | Lower north pump |
|---|---:|---:|
| Northern water shipped to Cove | 40 | 10 |
| Northern food | 240 | 240 |
| Cove food | 120 | 102 |
| Southern food including Cove | 240 | 222 |
| World food | 480 | 462 |

The first transfer difference occurs at step 6. Local stocks delay the first missed harvest until step 16. Water can remain in one reservoir while another region faces shortages. The choice to prioritize local deliveries drives the result. Alter the link order in [islands.json](../examples/islands.json) to test a different policy.

## Build and inspect

Use the module instance selector to edit one copy. Run from opening replays the full model with the changed values. The baseline stays fixed until a structural change, a new import or a reload of this workspace. Restore baseline undoes parameter edits. The pump shortcut loads the bundled example from scratch.

Under Place modules and connect ports, select a parent group and local module. Give the instance a unique identifier. The library includes modules imported in this tab. Definitions embedded in the world take precedence if the same ID and release are already present. Connect an output to an input with matching attribute names. A new connection goes last. Editing an existing pair changes its first link. Use zero to disable a route. Structural changes commit the current settings as a new baseline. Export first to retain the old structure.

Exports contain the current configuration, pinned module definitions and summary. Import recomputes results and uses the imported scenario as the new baseline. Replace World graph opens the flattened model for visual editing, branching and ranking. It replaces the current graph. It does not round-trip hierarchy metadata or create an editable group from an arbitrary graph.

## Developer contract

    node core/cli.mjs validate examples/islands.json
    node core/cli.mjs run examples/islands.json --summary

Use compileHierarchy(spec) to inspect the compiled graph, local IDs, node membership, ports mapped to transfer rules and resolved settings. runHierarchy(spec) returns that mapping plus per-step entity state, events, transfers and totals. MCP clients can request islands through simstack_example and use simstack_run.

A hierarchy-1 document contains steps, modules, root, metrics and links. A group has id, name and children. A leaf has id, name, ref (an exact module ID and release joined by @) and values (named overrides). A link has from and to in instanceID.port format and a nonnegative integer amount. Specify up to eight additive attribute names in metrics. Use consistent units everywhere. Do not sum prices, percentages or other nonadditive quantities.

All leaves share one graph and one clock. Module-specific step counts are superseded by the world horizon. Local rules run in depth-first order, then transfers in listed order. Debits compete for opening stock and arrivals become usable next step. Parent sums are computed from underlying entities, without extra stocks or duplicate accounting. Viewing a group does not alter the simulation.

Limits include 32 embedded modules, eight tree levels, 96 hierarchy nodes and the graph runtime's 32 entities, 96 total rules including links and 365 steps. This version uses a single resolution at every zoom level. It does not simulate whole countries at population scale.
