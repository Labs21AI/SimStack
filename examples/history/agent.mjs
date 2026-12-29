// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from "node:fs";
import { planningCases,scorePlans } from "../../core/agent-benchmark.mjs";
import { loadPanel, expansion } from "./panel.mjs";

const cases=planningCases(loadPanel(["ENPLANE","MRTSSM7225USN","HOUSTNSA","IPG2211N",...expansion]));
const mode=process.argv[2];
if(mode==="plain"||mode==="assisted"){
  console.log("Start at 100. Choose three moves H hold, D subtract 5, U add 5, applied before each month. Minimize 3 per unit short, 1 per unit excess. Each month shows point, median, 75th percentile. Optional top plans include expected total cost. Return one three-letter sequence per case.");
  for(const c of cases)console.log(JSON.stringify(c[mode]));
}else if(mode==="score"){
  const {plain,assisted}=JSON.parse(readFileSync(process.argv[3]));
  console.log(JSON.stringify(scorePlans(cases,plain,assisted),null,2));
}else throw Error("Use plain, assisted, or score FILE");
