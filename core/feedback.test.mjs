// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { runFeedback } from "./index.mjs";
import { readFileSync } from "node:fs";
const spec = JSON.parse(readFileSync(new URL("../examples/shared-capacity.json", import.meta.url)));

test("overload affects later capacity and all jobs are accounted for", () => {
  const run = runFeedback(spec), control = runFeedback({...spec, wear:0});
  assert.deepEqual(run.frames[0].grants,control.frames[0].grants);
  assert.equal(run.frames[1].available,94);
  assert.ok(run.ends.cost > control.ends.cost);
  for (const f of run.frames) {
    assert.ok(f.grants.reduce((s,x)=>s+x,0) <= f.available);
    f.demand.forEach((d,i) => assert.equal(d,f.grants[i]+f.backlog[i]));
  }
  const arrivals=spec.actors.flatMap(a=>a.arrivals).reduce((s,x)=>s+x,0);
  assert.equal(arrivals,run.ends.served+run.ends.backlog.reduce((s,x)=>s+x,0));
});
test("a quiet period restores capacity and malformed inputs fail",()=>{
  const quiet={...spec, actors:[{id:"a",penalty:1,arrivals:[150,0,0,0]}]};
  assert.equal(runFeedback(quiet).ends.damage,0);
  assert.throws(()=>runFeedback({...spec,actors:[spec.actors[0],spec.actors[0]]}));
  assert.throws(()=>runFeedback({...spec,wear:101}));
});

test("a commitment charges once, interrupts service and comes online after the delay",()=>{
  const project = {start:1,delay:2,units:40,price:120,disruption:5};
  const r = runFeedback({...spec,project});
  assert.deepEqual(r.frames[0],runFeedback(spec).frames[0]);
  assert.deepEqual(r.frames.map(f=>f.installed),[100,100,100,140,140,140]);
  assert.equal(r.frames[1].available,89);
  assert.equal(r.ends.cost,r.frames.reduce((s,f)=>s+f.loss,0)+120);
  assert.throws(()=>runFeedback({...spec,project:{...project,delay:0}}));
});
test("a late sunk cost is not refunded at the end of the horizon",()=>{
  const project={start:5,delay:2,units:40,price:120,disruption:0};
  assert.equal(runFeedback({...spec,project}).ends.cost,runFeedback(spec).ends.cost+120);
});

const auction={...spec,allocation:"auction",actors:spec.actors.map((a,i)=>({
  ...a,budget:300,bid:i+1,ceiling:5
}))};
test("private scarcity responses, spending limits and treasury reconcile",()=>{
  const {frames,ends}=runFeedback(auction);
  assert.deepEqual(frames[0].grants,[30,70]);
  assert.deepEqual(frames[1].offers,[2,2]);
  assert.equal(ends.treasury+ends.wallets[0]+ends.wallets[1],600);
  for (const f of frames) {
    assert.ok(f.wallets.every(x=>x>=0));
    f.grants.forEach((g,i)=>assert.equal(f.payments[i],g*f.offers[i]));
  }
  assert.equal(ends.cost,frames.reduce((s,f)=>s+f.loss,0));
});
test("a broke bidder cannot spend another actor's credits",()=>{
  const zero=structuredClone(auction);
  zero.actors[1].budget=0;
  assert.equal(runFeedback(zero).frames[0].grants[1],0);
  zero.actors[0].ceiling=0;
  assert.throws(()=>runFeedback(zero));
});
