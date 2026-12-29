// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { replayEpisode } from "./episodes.mjs";
import { loadPanel } from "../examples/history/panel.mjs";
const series=loadPanel(["ENPLANE","MRTSSM7225USN","HOUSTNSA","IPG2211N"]);
test("forecasts and locked decisions cannot see unpublished months",()=>{
  const base=replayEpisode(series,44);
  const changed=structuredClone(series);
  changed.forEach(s=>s.values.fill(s.values[40]*2,41));
  const other=replayEpisode(changed,44);
  assert.deepEqual(base.actors.map(a=>a.forecast),other.actors.map(a=>a.forecast));
  assert.equal(base.summary.simple,other.summary.simple);
  assert.equal(base.summary.feedback,other.summary.feedback);
  assert.notEqual(base.summary.hold,other.summary.hold);
});
test("both options receive identical historical arrivals",()=>{
  const r=replayEpisode(series,182);
  for(const option of r.results)for(const f of option.frames)
    f.demand.forEach((x,i)=>assert.equal(x-(option.frames[f.tick-1]?.backlog[i]??0),r.actors[i].actual[f.tick]));
  assert.throws(()=>replayEpisode(series,245));
});
