// SPDX-License-Identifier: MPL-2.0
import { runFeedback } from "../core/index.mjs";
import { readFileSync } from "node:fs";
const spec=JSON.parse(readFileSync(new URL("shared-capacity.json",import.meta.url)));
spec.actors[0]={...spec.actors[0],budget:1200,bid:1,ceiling:5};
spec.actors[1]={...spec.actors[1],budget:900,bid:3,ceiling:4};
for (const allocation of ["proportional","auction"]){
  const {frames,ends}=runFeedback({...spec,allocation});
  const participants=spec.actors.map((a,i)=>({
    id:a.id, waitingCost:frames.reduce((s,f)=>s+f.backlog[i]*a.penalty,0),
    spent:a.budget-(ends.wallets?.[i]??a.budget)
  }));
  console.log(JSON.stringify({allocation,participants,ends}));
}
