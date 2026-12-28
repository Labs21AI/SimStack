// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from "node:fs";
import { diagnoseNetwork, runNetwork } from "../core/index.mjs";
const config = JSON.parse(readFileSync(new URL("./network.json", import.meta.url)));
const variants = {
  baseline: {},
  noClaims: { exposure: 0 },
  insulatedPayroll: { feedback: false },
  fixedRate: { policy: false },
  lowerMomentum: { momentum: 80 },
  higherMomentum: { momentum: 84 },
  fullFunding: { backstop: 100 },
  moreCapital: { capital: 14 },
  noForcedSales: { liquidation: 0 },
  lowerLTV: { ltv: 80 },
  noRent: { rent: 0 },
};
const seeds = Array.from({ length: 100 }, (_, i) => 101 + i);
const rows = seeds.map((seed) =>
  Object.fromEntries(
    Object.entries(variants).map(([name, patch]) => [
      name,
      diagnoseNetwork(runNetwork({ ...config, ...patch, seed })),
    ]),
  ),
);
const summary = Object.keys(variants).map((name) => {
  const count = (fn) => rows.filter((r) => fn(r[name], r.baseline)).length;
  return {
    name,
    sequence: count((a) => a.episode),
    bankFailure: count((a) => a.failures),
    secondaryWave: count((a) => a.secondary),
    allBanksFailed: count((a) => a.failures === 4),
    allFirmsClosed: count((a) => a.closures === 4),
    lost: count((a, b) => b.episode && !a.episode),
    added: count((a, b) => !b.episode && a.episode),
    fewerFailedBanks: count((a, b) => a.failures < b.failures),
  };
});
if (process.argv.includes("--json"))
  console.log(JSON.stringify({ config, variants, seeds, rows, summary }));
else console.table(summary);
