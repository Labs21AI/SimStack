// SPDX-License-Identifier: MPL-2.0
import { runGraph, validateGraph } from "./graph.mjs";

// Compare two allocations. Track the earliest changed balance and its
// structural distance. Distance alone cannot identify a causal pathway.
export function traceAllocation(graph, source, attribute, alternatives, outcome) {
  validateGraph(graph);
  const entity = graph.entities.find(e=>e.id===source);
  if (!entity || !Object.hasOwn(entity.attributes,attribute) ||
      !Array.isArray(alternatives) || alternatives.length!==2 ||
      !Array.from(alternatives).every(x=>Number.isInteger(x)&&x>=0&&x<=1e7))
    throw Error("Select a source balance and two quantities");
  const metrics=graph.entities.flatMap(e=>Object.keys(e.attributes).map(k=>e.id+"."+k));
  if (!metrics.includes(outcome)) throw Error("Unknown outcome");
  const origin=source+"."+attribute;
  const distances=new Map([[origin,0]]);
  for(const [metric,depth] of distances){
    for(const r of graph.rules){
      const target=r.to+"."+r.attribute;
      const inputs=[r.from+"."+r.watch];
      const outputs=[target];
      if (r.kind==="transfer"){
        inputs.push(r.from+"."+r.attribute);
        outputs.push(r.from+"."+r.attribute);
        if(r.goal) inputs.push(target);
      }
      if(inputs.includes(metric))for(const next of outputs)
        if(!distances.has(next))distances.set(next,depth+1);
    }
  }
  const paths=alternatives.map(quantity=>{
    const copy=structuredClone(graph);
    copy.entities.find(e=>e.id===source).attributes[attribute]=quantity;
    const initial=Object.fromEntries(copy.entities.map(e=>[e.id,e.attributes]));
    return [initial,...runGraph(copy).frames.map(f=>f.state)];
  });
  const effects=metrics.map(metric=>{
    const [id,key]=metric.split(".");
    const delta=paths[0].map((s,i)=>paths[1][i][id][key]-s[id][key]);
    const first=delta.findIndex(x=>x!==0);
    return {metric,distance:distances.get(metric)??null,first:first<0?null:first,delta};
  });
  return {effects,outcome:effects.find(e=>e.metric===outcome)};
}
