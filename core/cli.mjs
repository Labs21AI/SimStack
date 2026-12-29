#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from "node:fs";
import {
  execute,
  runWorldModel,
  comparePolicies,
  runPopulation,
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
  experiment,
} from "./index.mjs";

const help = `Usage: node core/cli.mjs run|compare|explain|validate|experiment FILE [--demand FILE] [--branch INDEX] [--step N] [--summary]
Use - for stdin. JSON goes to stdout. Compare supports timelines, a connected world or a graph with goals.`;
function read(path) {
  const raw = readFileSync(path === "-" ? 0 : path, "utf8");
  if (raw.length > 16000000) throw Error("Maximum input size is 16 million characters");
  return JSON.parse(raw);
}
function main([command, file, ...args]) {
  if (command === "--help") return console.log(help);
  if (!file || !["run", "compare", "explain", "validate", "experiment"].includes(command))
    throw Error(help);
  let summary = false,
    demand,
    branch,
    step;
  while (args.length) {
    const flag = args.shift();
    if (flag === "--summary") summary = true;
    else if (command === "explain" && flag === "--branch" && args.length)
      branch = Number(args.shift());
    else if (command === "explain" && flag === "--step" && args.length) step = Number(args.shift());
    else if (flag === "--demand" && args.length) demand = read(args.shift());
    else throw Error(help);
  }
  const raw = read(file);
  if (command === "experiment") {
    if (demand !== undefined) throw Error("Demand traces apply only to worlds");
    const result = experiment(raw.spec ?? raw);
    console.log(JSON.stringify(summary ? result.check : result));
    return;
  }
  if (raw.customRank) throw Error("Replay custom rank functions through the JS API");
  const data = raw.world ?? raw.config ?? raw;
  let result;
  if (command === "explain") {
    if (demand !== undefined) throw Error("Demand traces apply only to worlds");
    result = timelineDrivers(data, branch)(step);
  } else if (data.version === "search-1") {
    if(command==="compare"||demand!==undefined)throw Error("Use run or validate.");
    const run=optimizeTimeline(data);
    result=summary?run.ends:run;
  } else if (data.version === "futures-1") {
    if(command==="compare"||demand!==undefined)throw Error("Use run or validate.");
    const run=sampleFutures(data);
    result=summary?run.ends:run;
  } else if (data.version === "persistent-1") {
    if(command==="compare"||demand!==undefined)throw Error("Use run or validate.");
    const run=runPersistent(data);
    result=summary?run.ends:run;
  } else if (data.version === "calibration-1") {
    if(command==="compare"||demand!==undefined)throw Error("Use run or validate.");
    const run=calibrateGraph(data);
    result=summary?run.ends:run;
  } else if (data.version === "autopilot-1") {
    if(command==="compare"||demand!==undefined)throw Error("Use run or validate.");
    const run=runAutopilot(data);
    result=summary?run.ends:run;
  } else if (data.version === "replay-1") {
    if(command==="compare"||demand!==undefined)throw Error("Use run or validate.");
    const run=replayHistory(data);
    result=summary?run.ends:run;
  } else if (data.version === "hierarchy-1") {
    if(command==="compare"||demand!==undefined)throw Error("Use run or validate with a hierarchy.");
    const run=runHierarchy(data);
    result=summary?run.ends:run;
  } else if (data.version === "module-1") {
    if(command==="compare"||demand!==undefined)throw Error("Use run or validate with a module.");
    const run=runModule(data);
    result=summary?run.ends:run;
  } else if (data.version === "timelines-1") {
    if (demand !== undefined) throw Error("Demand traces apply only to worlds");
    const run = runTimelines(data);
    result = summary ? run.ends : run;
  } else if (command === "compare" && data.version === "graph-1") {
    if (demand !== undefined) throw Error("Demand traces apply only to worlds");
    result = compareGraphAgents(data);
  } else if (data.version === "graph-1" || data.version === "capacity-1") {
    if (command === "compare" || demand !== undefined) throw Error("Expected a connected world");
    const run = data.version === "graph-1" ? runGraph(data) : runCapacity(data);
    result = summary ? run.ends : run;
  } else if (data.version === "network-1" || data.version === "cycle-1") {
    if (command === "compare" || demand !== undefined) throw Error("Expected a connected world");
    const run = data.version === "network-1" ? runNetwork(data) : runCycle(data);
    result = summary ? run.ends : run;
  } else if (data.version === "economy-1") {
    if (command === "compare" || demand !== undefined) throw Error("Expected a connected world");
    const run = runEconomy(data);
    result = summary ? run.ends : run;
  } else if (data.version === "social-1") {
    if (command === "compare" || demand !== undefined) throw Error("Expected a connected world");
    const run = runSocial(data);
    result = summary ? run.ends : run;
  } else if (data.version === "queue-1") {
    if (command === "compare" || demand !== undefined) throw Error("Expected a connected world");
    const run = runQueue(data);
    result = summary ? run.ends : run;
  } else if (data.version === "population-1") {
    if (command === "compare" || demand !== undefined) throw Error("Expected a connected world");
    const run = runPopulation(data, { inspect: raw.person?.id });
    result = summary ? run.ends : run;
  } else if (data.version === "world-1") {
    if (command === "compare") {
      const pair = comparePolicies(data, { demand });
      result = summary
        ? {
            fixed: pair.fixed.ends.delivered,
            adaptive: pair.adaptive.ends.delivered,
            delta: pair.delta,
          }
        : pair;
    } else {
      const run = runWorldModel(data, { demand });
      result = summary ? run.ends : run;
    }
  } else {
    if (command === "compare" || demand !== undefined) throw Error("Expected a connected world");
    const run = execute(data);
    result = summary ? run.ends : run;
  }
  console.log(JSON.stringify(command === "validate" ? { valid: true } : result));
}
try {
  main(process.argv.slice(2));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
