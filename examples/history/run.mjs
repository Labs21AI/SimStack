// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from "node:fs";
import { replayHistory, auditHistory, auditRamps } from "../../core/index.mjs";
const reports = ["ENPLANE", "MRTSSM7225USN", "HOUSTNSA", "IPG2211N"].map((id) => {
  const data = JSON.parse(readFileSync(new URL("./" + id + ".json", import.meta.url)));
  if (
    data.id !== id ||
    data.firstMonth !== "2005-01" ||
    data.values.length !== 252 ||
    data.start !== 120 ||
    data.split !== 168 ||
    data.penalty !== 3
  )
    throw Error("Invalid fixture " + id);
  return replayHistory(data);
});
const results = reports.map(({ config, ends, rows }) => {
  const { reference, costs, improvement } = ends;
  const held = rows.filter((r) => r.t >= config.split);
  return {
    id: config.id,
    reference,
    savedPct: 100 * improvement,
    monthsBetter: held.filter((r) => r.costs.simulation < r.costs[reference]).length,
    ...costs,
  };
});
const meanPct = results.reduce((s, x) => s + x.savedPct, 0) / results.length;
if (process.argv.includes("--ramps"))
  console.log(
    JSON.stringify(
      [0.025, 0.05, 0.1].map((rate) =>
        auditRamps(
          reports.map((r) => r.config),
          rate,
        ),
      ),
      null,
      2,
    ),
  );
else if (process.argv.includes("--audit"))
  console.log(JSON.stringify(auditHistory(reports.map((r) => r.config)), null, 2));
else if (process.argv.includes("--json"))
  console.log(JSON.stringify({ results, meanPct, reports }));
else {
  console.table(results);
  console.log("Equal weight mean savings (%)", meanPct);
}
