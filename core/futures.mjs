// SPDX-License-Identifier: MPL-2.0
import { prepareTimelines } from "./timelines.mjs";
function sampleFutures(spec) {
  const { timeline, branch, input, min, max, seed, trials } = spec;
  if (
    spec.version !== "futures-1" ||
    ![min, max, seed, trials, branch].every(Number.isSafeInteger) ||
    min < 0 ||
    max < min ||
    max > 1e7 ||
    seed < 0 ||
    seed > 4294967295 ||
    trials < 1 ||
    trials > 10000
  )
    throw Error("Check range, seed and trial count (1–10,000).");
  prepareTimelines(timeline);
  const model = structuredClone(timeline),
    { graph, branches } = model;
  const source = graph.entities.find((e) =>
    Object.keys(e.attributes).some((k) => e.id + "." + k === input),
  );
  if (!source || !branches[branch]) throw Error("Choose an opening variable and branch.");
  const cost =
    graph.steps *
    (1 +
      graph.rules.length +
      graph.entities.length * (1 + graph.rules.filter((r) => r.goal).length));
  if (cost * Math.min(max - min + 1, trials) > 1000000)
    throw Error("Reduce trials, input range or graph size.");
  const cache = new Map(),
    values = [];
  let rand = seed;
  for (let i = 0; i < trials; i++) {
    rand = (Math.imul(1664525, rand) + 1013904223) >>> 0;
    const draw = min + Math.floor((rand / 4294967296) * (max - min + 1));
    if (!cache.has(draw)) {
      source.attributes[input.split(".")[1]] = draw;
      const { series, play } = prepareTimelines(model);
      const baseline = series.at(-1),
        alternative = play(branches[branch].changes).at(-1);
      cache.set(draw, { draw, baseline, alternative, delta: alternative - baseline, count: 0 });
    }
    const row = cache.get(draw);
    row.count++;
    values.push(row.delta);
  }
  values.sort((a, b) => a - b);
  const q = (p) => values[Math.ceil(p * trials) - 1];
  return {
    config: structuredClone(spec),
    pairs: [...cache.values()],
    ends: {
      metric: model.metric,
      trials,
      distinct: cache.size,
      higher: values.filter((x) => x > 0).length,
      equal: values.filter((x) => x === 0).length,
      lower: values.filter((x) => x < 0).length,
      p10: q(0.1),
      median: q(0.5),
      p90: q(0.9),
    },
  };
}
export { sampleFutures };
