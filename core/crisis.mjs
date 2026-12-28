// SPDX-License-Identifier: MPL-2.0
// Observe completed network runs. Never feed classifications into the economy.
function diagnoseNetwork({ frames }) {
  let episode = null;
  for (let i = 0; i < frames.length - 1 && !episode; i++) {
    const peak = frames[i],
      p = peak.finance.price;
    if (
      p < 108 ||
      peak.output <= 0 ||
      p < (frames[i - 1]?.finance.price ?? 90) ||
      p <= frames[i + 1].finance.price
    )
      continue;
    let losses = null,
      fall = null,
      failure = null,
      credit = null;
    for (const f of frames.slice(i + 1, i + 9)) {
      const a = f.finance;
      if (a.price > p) break;
      if (a.loss > 0 && a.defaults > 0) losses ??= f.quarter;
      if (a.price <= p * 0.8) fall ??= f.quarter;
      if (losses && a.cascade.some((e) => e.wave === 0 && a.banks[e.bank].loss > 0))
        failure ??= f.quarter;
      if (failure && a.capacity <= 0.65 && a.capacity < peak.finance.capacity) credit ??= f.quarter;
      if (!credit || !fall) continue;
      const hit = frames.find(
        (r) => r.quarter >= f.quarter && r.quarter <= credit + 4 && r.output <= peak.output * 0.9,
      );
      if (hit) {
        episode = { peak: peak.quarter, losses, fall, failure, credit, confirmed: hit.quarter };
        break;
      }
    }
  }
  return {
    episode,
    failures: frames.at(-1).finance.failures,
    secondary: frames.reduce((n, f) => n + f.finance.cascade.filter((e) => e.wave > 0).length, 0),
    closures: frames.at(-1).firms.filter((f) => f.closed).length,
    minimum: Math.min(...frames.map((f) => f.output)),
    final: frames.at(-1).output,
  };
}
export { diagnoseNetwork };
