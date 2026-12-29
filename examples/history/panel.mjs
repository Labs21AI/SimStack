// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { auditHistory } from "../../core/robust.mjs";
import { auditRamps } from "../../core/ramp.mjs";

export const expansion = ["MRTSSM4451USN", "MRTSSM447USN", "IMPCA", "IMPMX", "IMPJP"];
export function loadPanel(ids) {
  if (new Set(ids).size !== ids.length) throw Error("Duplicate series");
  return ids.map(id => {
    if (!/^[A-Z0-9]+$/.test(id)) throw Error("Invalid series ID");
    const data = JSON.parse(readFileSync(new URL(id + ".json", import.meta.url)));
    if (data.id !== id || data.firstMonth !== "2005-01" || data.values.length !== 252 ||
        data.start !== 120 || data.split !== 168 || data.penalty !== 3)
      throw Error("Protocol mismatch for " + id);
    return data;
  });
}

export function evaluatePanel(ids) {
  const data = loadPanel(ids);
  const monthly = auditHistory(data);
  const { vsPoint, vsGreedy } = auditRamps(data);
  return { ids, monthly, vsGreedy, vsPoint };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(evaluatePanel(expansion), null, 2));
