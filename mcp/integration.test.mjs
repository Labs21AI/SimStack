// SPDX-License-Identifier: MPL-2.0
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

test(
  "assistant discovers, revises, runs and compares models over stdio",
  { timeout: 20000 },
  async () => {
    const client = new Client({ name: "integration-test", version: "1" });
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL("./server.mjs", import.meta.url))],
    });
    try {
      await client.connect(transport);
      const { tools } = await client.listTools();
      assert.equal(tools.length, 5);
      async function call(name, args) {
        const r = await client.callTool({ name, arguments: args });
        assert.ok(!r.isError, r.content[0].text);
        assert.deepEqual(JSON.parse(r.content[0].text), r.structuredContent);
        return r.structuredContent;
      }
      const sample = (name) => call("simstack_example", { name });
      const islands=await sample("islands");
      assert.equal((await call(islands.tool,islands.arguments)).totals.islands.food,480);
      const utility=await sample("catchment");
      assert.equal((await call(utility.tool,utility.arguments)).state.tank.water,260);
      const queue = await sample("queue");
      assert.equal((await call(queue.tool, queue.arguments)).meanWait, 17);
      queue.arguments.model.servers = 3;
      assert.equal((await call(queue.tool, queue.arguments)).meanWait, 5.6);
      const timelines=(await sample("timelines")).arguments;
      const history = timelines.model;
      const experiments = [
        {version:"search-1",timeline:history,branch:1,direction:"max",divisions:1},
        {version:"futures-1",timeline:history,branch:1,input:"lake.water",min:80,max:160,seed:42,trials:2000},
        {version:"persistent-1",graph:history.graph,steps:500},
        {version:"calibration-1",graph:history.graph,rule:0,metric:"town.water",observations:[6,12,18,24],holdout:1,min:1,max:10},
        {version:"autopilot-1",timeline:history,rounds:2,direction:"max"},
      ];
      for (const experiment of experiments) {
        const cli = fileURLToPath(new URL("../core/cli.mjs", import.meta.url));
        const summary = execFileSync(process.execPath, [cli,"run","-","--summary"], {
          input: JSON.stringify(experiment), encoding:"utf8",
        });
        assert.deepEqual(await call("simstack_run",{model:experiment}),JSON.parse(summary));
      }
      const paths=await call("simstack_compare",timelines);
      assert.deepEqual(paths,await call("simstack_run",timelines));
      assert.equal(paths.paths.length,3);
      const drivers=await call("simstack_explain",{...timelines,branch:1});
      assert.equal(drivers.jointEffect,6);
      assert.equal(drivers.rows[0].rule,2);
      const comparison=await call("simstack_compare",(await sample("resupply")).arguments);
      assert.equal(comparison.reactive[0].meanGap,6);
      assert.ok(comparison.adaptive[0].meanGap<1);
      const model = (await sample("dispatch")).arguments.model;
      assert.deepEqual(await call("simstack_compare", { model }), {
        fixed: 560,
        adaptive: 800,
        delta: 240,
      });
      for (const name of [
        "resupply",
        "water",
        "attention",
        "fulfillment",
        "capacity",
        "network",
        "cycle",
        "economy",
        "reach",
        "dispatch",
        "commuters",
        "draft",
        "staffing",
      ]) {
        const s = await sample(name);
        const r = await call(s.tool, s.arguments);
        if (name === "resupply") assert.equal(r.agents.length, 2);
        if (name === "water") assert.equal(r.state.farm.fruit, 24);
        if (name === "attention") assert.equal(r.state.community.members, 44);
        if (name === "fulfillment") assert.equal(r.completed+r.transit+r.waiting,1260);
        if (name === "capacity") assert.equal(r.arrivals, r.completed + r.waiting);
        if (name === "network") assert.equal(r.finance.failures, 4);
        if (name === "cycle") assert.equal(r.episodes[0].recovered, 19);
        if (name === "economy") assert.equal(r.flows.spend.paid, 15000);
        if (name === "reach") assert.equal(r.reached, 6485);
        if (name === "staffing") assert.equal(r.tested, 24);
        if (name === "draft") assert.equal(r.metric, "cash");
        if (name === "commuters") assert.equal(r.served + r.missed, 140000);
        if (name === "dispatch") assert.equal(r.delivered, 800);
      }
      for (const [name, args] of [
        ["simstack_run", { model: { version: "queue-1" } }],
        ["simstack_example", { name: "../LICENSE" }],
        ["simstack_run", { model: { payload: "x".repeat(66000) } }],
      ]) {
        assert.equal((await client.callTool({ name, arguments: args })).isError, true);
      }
      assert.equal((await sample("queue")).arguments.model.servers, 2);
    } finally {
      await client.close();
    }
  },
);
