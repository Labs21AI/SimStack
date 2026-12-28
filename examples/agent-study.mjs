// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from "node:fs";
import { compareGraphAgents } from "../core/index.mjs";
const base = JSON.parse(readFileSync(new URL("./resupply.json", import.meta.url)));
const shortage = structuredClone(base);
shortage.entities[0].attributes.kits = 12;
shortage.rules[4].amount = 5;
const pulses = JSON.parse(readFileSync(new URL("./bursts.json", import.meta.url)));
console.log("Scenario · Policy · North gap · South gap");
for (const [scenario, model] of Object.entries({ steady: base, shortage, pulses })) {
  const results = compareGraphAgents(model);
  for (const [policy, agents] of Object.entries(results))
    console.log(scenario, policy, ...agents.map((a) => a.meanGap.toFixed(2)));
}
