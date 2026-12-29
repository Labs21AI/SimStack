// SPDX-License-Identifier: MPL-2.0
import { prepareTimelines } from "./timelines.mjs";
import { simulateGraph } from "./graph.mjs";

// All policies receive the same simulated menu. Only one interval is committed.
function* planIntervals(spec) {
  const { version, timeline, direction, rounds } = structuredClone(spec);
  if (
    version !== "autopilot-1" ||
    !["min", "max"].includes(direction) ||
    !Number.isInteger(rounds) ||
    rounds < 1 ||
    rounds > 8
  )
    throw Error("Choose a direction and 1–8 decisions.");
  const { series, play, revise, checkpoint } = prepareTimelines(timeline);
  const { fork, graph, metric, branches } = timeline;
  if (rounds > graph.steps - fork) throw Error("Choose no more decisions than remaining steps.");
  const [id, k] = metric.split(".");
  const read = (f) => f.state[id][k];
  const actions = [{ name: "Baseline", changes: [] }, ...branches];
  let prior = checkpoint;
  const values = series.slice(0, fork + 1),
    decisions = [];
  for (let i = 1; i <= rounds; i++) {
    const through = fork + Math.ceil((i * (graph.steps - fork)) / rounds);
    const simulations = actions.map((a) =>
      simulateGraph({ ...revise(a.changes), steps: through }, "adaptive", prior),
    );
    const options = actions.map(({ name, changes }, choice) => ({
      name,
      choice,
      changes,
      projected: read(simulations[choice].frames.at(-1)),
    }));
    const menu = {
      metric,
      direction,
      step: values.length - 1,
      through,
      horizon: graph.steps,
      current: values.at(-1),
      options,
    };
    const decision = yield structuredClone(menu);
    if (
      !Number.isInteger(decision?.choice) ||
      !options[decision.choice] ||
      typeof decision.reason !== "string" ||
      !decision.reason.trim() ||
      decision.reason.length > 300 ||
      Object.keys(decision).length !== 2
    )
      throw Error("Expected a listed choice and short reason.");
    const { choice, reason } = decision;
    const chosen = simulations[choice].frames;
    prior = chosen.at(-1);
    values.push(...chosen.map(read));
    decisions.push({ ...menu, choice, reason });
  }
  const fixed = actions.map(({ name, changes }, i) => ({
    name,
    final: i ? play(changes).at(-1) : series.at(-1),
  }));
  return {
    config: { version, timeline, direction, rounds },
    decisions,
    values,
    ends: { metric, final: values.at(-1), fixed, choices: decisions.map((d) => d.choice) },
  };
}
function runAutopilot(spec) {
  const plan = planIntervals(spec);
  let step = plan.next();
  while (!step.done) {
    const { options, direction } = step.value;
    const best = options.reduce((a, b) =>
      (direction === "max" ? b.projected > a.projected : b.projected < a.projected) ? b : a,
    );
    step = plan.next({
      choice: best.choice,
      reason: "Best next interval (" + direction + "). Ties use menu order.",
    });
  }
  return { ...step.value, policy: "local" };
}
async function runDecisionAgent(spec, decide) {
  const plan = planIntervals(spec);
  let step = plan.next();
  while (!step.done) step = plan.next(await decide(step.value));
  return { ...step.value, policy: "external" };
}
export { runAutopilot, runDecisionAgent };
