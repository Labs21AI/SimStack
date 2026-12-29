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
