# Share a simulation module

Open **Modules** in the offline builder. Pick Water utility, change the pump limit to 5, and preview the distribution tank. It should hold 120 units at step 20, down from 260. Export a new release or choose Replace World graph to edit a copy. The original stays in the library. Import accepts local module JSON under 1 MB. Imported entries disappear on reload.

## Make a contribution

1. Save your edits in World graph. Choose Modules → Package World graph. Set an ID and release, preview, then export. The builder exposes the first 24 rule amounts by default.
2. Edit the JSON name, description, settings and ports. Explain time steps and units. Start from [a water utility](../examples/catchment.json), [a village](../examples/village.json) or [a creator network](../examples/publisher.json).
3. Run the checks below. Submit the file, assumptions and a regression test with expected output in a pull request. Include attribution for any external inputs. Adding a preset to the bundled builder and MCP catalog requires a separate explicit registration in their example lists.

```sh
node core/cli.mjs validate examples/catchment.json
node core/cli.mjs run examples/catchment.json --summary
npm test
```

## JavaScript SDK

```js
import { readFileSync } from "node:fs";
import { moduleCatalog, runModule } from "./core/index.mjs";
const item = JSON.parse(readFileSync("examples/catchment.json"));
const library = moduleCatalog([item]);
const run = runModule(library.get("catchment@1.0.0"), { pump: 5 });
console.log(run.ends.state.tank.water);
```

Use validateModule(item) to check the contract and instantiateModule(item, overrides) to obtain an independent graph. The catalog lists and resolves exact releases. Duplicate ID and release pairs fail. Run exports contain the tuned configuration for replay. MCP accepts module-1 in simstack_run.

## Contract

A module-1 package contains id, release (three numeric components), name, description, graph, settings and ports. Its graph follows [graph-1](graph.md). IDs, setting keys and port keys follow the graph identifier convention. Names and labels allow 48 characters, descriptions 350.

A setting maps a unique key and label to a zero-based rule and field. Supported fields are amount, minimum and existing goal target or memory. A port maps a key to a local entity and attribute with direction in or out. Up to 24 settings and 32 ports are allowed. All input is declarative JSON. The SDK does not load plugin scripts or contact a registry. Model assumptions and meaningful units still require human review.
