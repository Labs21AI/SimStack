// SPDX-License-Identifier: MPL-2.0
import { compareRamps } from "../../core/ramp.mjs";
import { evaluatePanel, loadPanel } from "./panel.mjs";
import { pathToFileURL } from "node:url";

export const reserved = ["IPG311N","IPG322N","IPG325N","IPG331N"];
export function validatePanel() {
  const report=evaluatePanel(reserved);
  const range=report.vsGreedy.interval;
  const differences=loadPanel(reserved).map(s=>{
    const {rows}=compareRamps(s);
    const changed=rows.filter(r=>r.levels.greedy!==r.levels.lookahead);
    return {id:s.id, months:rows.length, changed:changed.map(r=>({
      month:new Date(Date.UTC(2005,r.t,1)).toISOString().slice(0,7),
      greedy:r.levels.greedy, lookahead:r.levels.lookahead, observed:r.observed,
      extraCost:r.losses.lookahead-r.losses.greedy
    }))};
  });
  return { ...report, differences, primary:"vsGreedy", passed:range!==null && range[0]>0 };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(validatePanel(),null,2));
