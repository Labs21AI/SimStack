// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from "node:fs";
import { runCycle } from "../core/index.mjs";

const reference = JSON.parse(readFileSync(new URL("./cycle.json", import.meta.url)));
const cases = {
  reference: {},
  immediateHiring: { lag: false },
  noInventoryCorrection: { adjustment: 0 },
  tightCredit: { credit: 25 },
  looseCredit: { credit: 100 },
  noBenefits: { benefit: 0 },
  higherBenefits: { benefit: 75 },
  highSpending: { spending: 95 },
  longer: { quarters: 160 },
};
const rows = [];
for (const [name, change] of Object.entries(cases)) {
  let noEpisode = 0,
    recovered = 0,
    rebounded = 0,
    average = 0,
    repeated = 0,
    salesRecovered = 0,
    periodicOutput = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const { frames, ends } = runCycle({ ...reference, ...change, seed });
    const first = ends.episodes[0];
    // A short repeating pattern suggests mechanical oscillation. Test the final 36 quarters.
    const tail = frames.slice(-36);
    if (
      new Set(tail.map((f) => f.output)).size > 1 &&
      Array.from({ length: 11 }, (_, i) => i + 2).some((p) =>
        tail.every((f, i) => i < p || tail[i - p].output === f.output),
      )
    )
      periodicOutput++;
    if (!first) noEpisode++;
    else {
      if (first.recovered) {
        recovered++;
        const salesAtPeak = frames[first.peak - 1].sales;
        if (
          Math.min(frames[first.recovered - 1].sales, frames[first.recovered - 2].sales) >=
          salesAtPeak
        )
          salesRecovered++;
      }
      if (ends.episodes.length > 1) repeated++;
      // Alternative definition, two successive quarters within 5% of the prior peak.
      if (
        frames.some(
          (f, i) =>
            f.quarter >= first.confirmed + 2 &&
            Math.min(f.output, frames[i - 1].output) >= 0.95 * first.level,
        )
      )
        rebounded++;
    }
    average += frames.slice(4).reduce((s, f) => s + f.output, 0) / (frames.length - 4);
  }
  rows.push({
    name,
    noEpisode,
    recovered,
    unresolved: 100 - noEpisode - recovered,
    rebounded,
    repeated,
    salesRecovered,
    periodicOutput,
    meanOutput: +(average / 100).toFixed(1),
  });
}
console.table(rows);
