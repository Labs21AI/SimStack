// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { traceAllocation } from "./cascade.mjs";
const graph={version:"graph-1",steps:6,
 entities:Array.from({length:6},(_,i)=>({id:"s"+i,name:"s"+i,x:i,y:1,attributes:{units:0}})),
 rules:Array.from({length:5},(_,i)=>({kind:"transfer",from:"s"+i,to:"s"+(i+1),attribute:"units",watch:"units",minimum:1,amount:10}))};
const trace=g=>traceAllocation(g,"s0","units",[0,10],"s5.units");
test("a fifth-order delivery takes five ticks and conserves the opening difference",()=>{
 const r=trace(graph);
 assert.deepEqual(r.effects.map(e=>e.distance),[0,1,2,3,4,5]);
 assert.deepEqual(r.effects.map(e=>e.first),[0,1,2,3,4,5]);
 for(let i=0;i<=6;i++)assert.equal(r.effects.reduce((s,e)=>s+e.delta[i],0),10);
 assert.equal(graph.entities[0].attributes.units,0);
});
test("a blocked route does not transmit a difference despite graph reachability",()=>{
 const copy=structuredClone(graph);
 copy.rules[2].amount=0;
 assert.equal(trace(copy).outcome.first,null);
 assert.equal(trace(copy).outcome.distance,5);
 assert.throws(()=>traceAllocation(graph,"s0","units",[0,-1],"s5.units"));
});
test("inventory delays the downstream difference",()=>{
 const copy=structuredClone(graph);
 copy.entities[4].attributes.units=50;
 assert.equal(trace(copy).outcome.first,6);
});
