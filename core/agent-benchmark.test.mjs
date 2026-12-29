// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { compareAgents, planningCases, scorePlans } from "./agent-benchmark.mjs";
import { loadPanel } from "../examples/history/panel.mjs";
const series=loadPanel(["IMPCA"]);

test("counterbalanced arms see only the same forecast and optional ranking",async()=>{
  const calls=[];
  const report=await compareAgents(series,async menu=>{
    assert.deepEqual(Object.keys(menu).sort(),menu.top?["caseId","forecast","top"]:["caseId","forecast"]);
    calls.push(menu);
    return menu.top?.[0][0]??"HHH";
  });
  assert.deepEqual(calls.map(c=>!!c.top),[false,true,true,false]);
  assert.deepEqual(calls[0].forecast,calls[1].forecast);
  assert.equal(report.totals.assisted,report.totals.planner);
  assert.equal(report.totals.plain,report.totals.hold);
  await assert.rejects(compareAgents(series,async()=>"USD"));
});
test("future observations cannot alter blinded prompts",()=>{
  const changed=structuredClone(series);
  changed[0].values.fill(1,178);
  const a=planningCases(series),b=planningCases(changed);
  assert.deepEqual(a[0].assisted,b[0].assisted);
  assert.notDeepEqual(a[0].actual,b[0].actual);
  assert.throws(()=>scorePlans(a,[],[]));
});
