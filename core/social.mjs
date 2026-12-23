// SPDX-License-Identifier: MPL-2.0
const socialChannels = ["Facebook", "Instagram", "TikTok", "X", "WhatsApp", "YouTube"];
function validateSocial(model) {
  const integer = (x, low, high) => Number.isInteger(x) && x >= low && x <= high;
  const decimal = (x, max, scale) =>
    Number.isFinite(x) && x >= 0 && x <= max && Math.abs(Math.round(x * scale) - x * scale) < 1e-9;
  const { people, days, start, share, discovery, channels, seed, scenario, context } = model;
  if (
    model.version !== "social-1" ||
    Object.keys(model).some(
      (k) =>
        ![
          "version",
          "scenario",
          "context",
          "people",
          "days",
          "start",
          "share",
          "discovery",
          "channels",
          "seed",
        ].includes(k),
    ) ||
    typeof scenario !== "string" ||
    !scenario.trim() ||
    scenario.length > 70 ||
    (context !== undefined && (typeof context !== "string" || context.length > 1500)) ||
    !integer(people, 1, 1000000) ||
    !integer(days, 1, 90) ||
    !integer(seed, 0, 4294967295) ||
    ![start, share, discovery].every((v) => decimal(v, 100, 10))
  )
    throw Error("Check the scenario, audience, days, seed and percentages (0–100, one decimal).");
  if (
    !channels ||
    typeof channels !== "object" ||
    Array.isArray(channels) ||
    !Object.keys(channels).length ||
    !Object.entries(channels).every(
      ([name, v]) => socialChannels.includes(name) && decimal(v, 5, 100),
    )
  )
    throw Error("Choose supported platforms and reach multipliers from 0 to 5 (two decimals).");
  if (people * days * Object.keys(channels).length > 30000000)
    throw Error("Reduce people, days or platforms to stay within 30 million exposure checks.");
}
function runSocial(config) {
  validateSocial(config);
  const { series, first, reached } = simulate(config);
  return {
    config: structuredClone(config),
    series,
    first,
    reached,
    ends: { reached, newReach: reached - series[0], reachRate: reached / config.people },
  };
}
export { validateSocial, runSocial };
// Deterministic draws. Each trial of the inner loop represents one unreached person.
function simulate({ people, days, start, share, discovery, channels, seed }) {
  function random() {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const ids = Object.keys(channels).sort();
  const first = Object.fromEntries(ids.map((k) => [k, 0]));
  let fresh = Math.round((people * start) / 100),
    reached = fresh;
  const series = [reached];
  for (let day = 1; day <= days; day++) {
    const rate = discovery / 100 + ((share / 100) * fresh) / people;
    const left = people - reached;
    fresh = 0;
    if (rate > 0)
      for (let i = 0; i < left; i++) {
        // Partial Fisher-Yates shuffle avoids systematic first-channel credit.
        for (let j = 0; j < ids.length; j++) {
          const k = j + Math.floor(random() * (ids.length - j));
          [ids[j], ids[k]] = [ids[k], ids[j]];
          const id = ids[j];
          if (random() < Math.min(1, rate * channels[id])) {
            fresh++;
            first[id]++;
            break;
          }
        }
      }
    reached += fresh;
    series.push(reached);
  }
  return { series, first, reached };
}
