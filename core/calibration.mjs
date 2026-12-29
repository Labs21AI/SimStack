// SPDX-License-Identifier: MPL-2.0
import { validateGraph, runGraph } from "./graph.mjs";
function calibrateGraph(spec) {
  const { version, graph, metric, observations, holdout, rule, min, max } = spec;
  validateGraph(graph);
  if (
    version !== "calibration-1" ||
    !Array.isArray(observations) ||
    observations.length > 365 ||
    ![...observations].every((x) => Number.isFinite(x) && x >= 0 && x <= 1e14) ||
    !Number.isInteger(holdout) ||
    holdout < 1 ||
    observations.length - holdout < 2
  )
    throw Error("Use at least two training observations and one held-out value, up to 365 steps.");
  if (
    !graph.entities.some((e) => Object.keys(e.attributes).some((k) => e.id + "." + k === metric)) ||
    !Number.isInteger(rule) ||
    !graph.rules[rule]
  )
    throw Error("Choose a metric and a rule.");
  if (
    !Number.isInteger(min) ||
    !Number.isInteger(max) ||
    min < 0 ||
    max > 100000 ||
    max < min ||
    max - min > 100
  )
    throw Error("Choose up to 101 consecutive integer amounts.");
  const [id, k] = metric.split("."),
    split = observations.length - holdout;
  const model = structuredClone(graph);
  if (
    (max - min + 1) *
      split *
      (graph.rules.length +
        graph.entities.length * (1 + graph.rules.filter((r) => r.goal).length)) >
    500000
  )
    throw Error("Reduce range or series length.");
  function predict(amount, steps) {
    model.steps = steps;
    model.rules[rule].amount = amount;
    return runGraph(model).frames.map((f) => f.state[id][k]);
  }
  function mae(values, start = 0) {
    return (
      values.reduce((sum, v, i) => sum + Math.abs(v - observations[i + start]), 0) / values.length
    );
  }
  let amount = min,
    trainMAE = Infinity,
    ties = 0;
  for (let n = min; n <= max; n++) {
    const error = mae(predict(n, split));
    if (error < trainMAE) {
      trainMAE = error;
      amount = n;
      ties = 1;
    } else if (error === trainMAE) ties++;
  }
  const predicted = predict(amount, observations.length);
  const holdoutMAE = mae(predicted.slice(split), split);
  const naiveMAE = mae(Array(holdout).fill(observations[split - 1]), split);
  const originalMAE = mae(
    predict(graph.rules[rule].amount, observations.length).slice(split),
    split,
  );
  return {
    config: structuredClone(spec),
    predicted,
    ends: { metric, amount, split, ties, trainMAE, holdoutMAE, naiveMAE, originalMAE },
  };
}
export { calibrateGraph };
