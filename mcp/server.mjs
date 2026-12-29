// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  execute,
  runQueue,
  runSocial,
  runEconomy,
  runCycle,
  runCapacity,
  runGraph,
  runModule,
  optimizeTimeline,
  sampleFutures,
  runPersistent,
  calibrateGraph,
  runAutopilot,
  replayHistory,
  runHierarchy,
  runTimelines,
  timelineDrivers,
  compareGraphAgents,
  runNetwork,
  runWorldModel,
  runPopulation,
  experiment,
  comparePolicies,
} from "../core/index.mjs";

// Only these bundled examples are readable. Callers supply inline data.
const samples = new Map(
  ["islands","catchment","village","publisher","timelines", "resupply", "water", "attention", "fulfillment", "capacity", "network", "cycle", "economy", "reach", "queue", "draft", "commuters", "dispatch", "staffing"].map(
    (name) => {
      const data = JSON.parse(
        readFileSync(new URL("../examples/" + name + ".json", import.meta.url), "utf8"),
      );
      return [name, data.model && !data.axes ? data.model : data];
    },
  ),
);
const server = new McpServer({ name: "simstack", version: "0.1.0" });
const object = z.record(z.string(), z.unknown());
function register(name, description, inputSchema, run) {
  server.registerTool(
    name,
    { description, inputSchema, annotations: { readOnlyHint: true, openWorldHint: false } },
    (args) => {
      try {
        if (Buffer.byteLength(JSON.stringify(args)) > 65536)
          throw Error("Use up to 64 KiB of inline JSON.");
        const result = run(args);
        return {
          structuredContent: result,
          content: [{ type: "text", text: JSON.stringify(result) }],
        };
      } catch (error) {
        return {
          isError: true,
          content: [{ type: "text", text: String(error.message).slice(0, 500) }],
        };
      }
    },
  );
}
register(
  "simstack_example",
  "Get editable inputs. Use islands for nested worlds, catchment, village or publisher for reusable modules, timelines for alternate futures, resupply for agents with memory, water or attention for editable entity graphs, fulfillment for linked processing stages, capacity for workloads, downtime and shared backups, network for housing and bank failures, cycle for endogenous recessions and recovery, economy for nested company cash flows, reach for social channels, draft for numerical Monte Carlo, queue for service lines, commuters for populations, dispatch for logistics or staffing for an experiment.",
  { name: z.enum([...samples.keys()]) },
  ({ name }) => ({
    tool: name === "staffing" ? "simstack_experiment" : "simstack_run",
    arguments: name === "staffing" ? { spec: samples.get(name) } : { model: samples.get(name) },
  }),
);
register(
  "simstack_run",
  "Run a reviewed model locally. Start with simstack_example and edit its arguments. Queue times are minutes. Population totals count requests across all rounds.",
  { model: object },
  ({ model }) => {
    switch (model.version) {
      case 1: {
        const r = execute(model);
        return { metric: model.metric, terminal: r.path.at(-1), means: r.ends };
      }
      case "timelines-1": return runTimelines(model).ends;
      case "search-1": return optimizeTimeline(model).ends;
      case "futures-1": return sampleFutures(model).ends;
      case "persistent-1": return runPersistent(model).ends;
      case "calibration-1": return calibrateGraph(model).ends;
      case "autopilot-1": return runAutopilot(model).ends;
      case "replay-1": return replayHistory(model).ends;
      case "hierarchy-1": return runHierarchy(model).ends;
      case "module-1": return runModule(model).ends;
      case "graph-1": return runGraph(model).ends;
      case "capacity-1": return runCapacity(model).ends;
      case "network-1":
        return runNetwork(model).ends;
      case "cycle-1":
        return runCycle(model).ends;
      case "economy-1":
        return runEconomy(model).ends;
      case "social-1":
        return runSocial(model).ends;
      case "queue-1":
        return runQueue(model).ends;
      case "population-1":
        return runPopulation(model).ends;
      case "world-1":
        return runWorldModel(model).ends;
      default:
        throw Error(
          "Expected version 1, search-1, futures-1, persistent-1, calibration-1, autopilot-1, replay-1, hierarchy-1, module-1, timelines-1, graph-1, capacity-1, network-1, cycle-1, economy-1, social-1, queue-1, population-1 or world-1.",
        );
    }
  },
);
register(
  "simstack_explain",
  "Rank settings for one timelines-1 alternative against baseline. Branch index starts at 0. Step defaults to the final step.",
  {model:object,branch:z.number().int().min(0).max(2).optional(),step:z.number().int().min(0).max(365).optional()},
  ({model,branch,step})=>timelineDrivers(model,branch)(step),
);
register(
  "simstack_compare",
  "Compare timelines for timelines-1, fixed and adaptive routing for world-1, or fixed, reactive and adaptive target gaps for graph-1 with goals.",
  { model: object },
  ({ model }) => {
    if (model.version === "timelines-1") return runTimelines(model).ends;
    if (model.version === "graph-1") return compareGraphAgents(model);
    if (model.version !== "world-1") throw Error("Provide a world-1 model.");
    const pair = comparePolicies(model);
    return {
      fixed: pair.fixed.ends.delivered,
      adaptive: pair.adaptive.ends.delivered,
      delta: pair.delta,
    };
  },
);
register(
  "simstack_experiment",
  "Rank changes to a numeric model, then evaluate baseline and selected inputs on fresh paired trials. Start with the staffing example. Results depend on assumptions.",
  { spec: object },
  ({ spec }) => {
    const { ranked, sensitivity, check } = experiment(spec);
    return { tested: ranked.length, top: ranked.slice(0, 5), sensitivity, check };
  },
);
await server.connect(new StdioServerTransport());
