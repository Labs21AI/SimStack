// SPDX-License-Identifier: MPL-2.0
import { traceAllocation } from "../../core/cascade.mjs";

const stages=["parts","assembly","packing","freight","store","orders"];
const graph={
  version:"graph-1",steps:6,
  entities:stages.map((id,i)=>({id,name:id,x:5+i*18,y:50,attributes:{units:0}})),
  rules:stages.slice(1).map((to,i)=>({
    kind:"transfer",from:stages[i],to,attribute:"units",watch:"units",minimum:1,amount:10
  }))
};
for(const reserve of [0,50]){
  graph.entities[4].attributes.units=reserve;
  const run=traceAllocation(graph,"parts","units",[0,10],"orders.units");
  console.log(JSON.stringify({reserve,...run}));
}
