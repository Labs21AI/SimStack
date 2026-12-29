// SPDX-License-Identifier: MPL-2.0
import { runFeedback } from "../core/index.mjs";
import { readFileSync } from "node:fs";
const spec=JSON.parse(readFileSync(new URL("shared-capacity.json",import.meta.url)));
const options=[null,0,1,2,3,4,5].map(start=>{
  const project=start===null?undefined:{start,delay:2,disruption:5,units:40,price:120};
  const {ends,frames}=runFeedback({...spec,project});
  return {start,total:ends.cost,unserved:ends.backlog.reduce((s,x)=>s+x,0),
    available:frames.map(f=>f.available)};
});
console.log(JSON.stringify(options,null,2));
