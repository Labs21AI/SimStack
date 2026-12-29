// SPDX-License-Identifier: MPL-2.0
import { runNetwork, diagnoseNetwork } from "../core/index.mjs";
import config from "./network.json" with { type: "json" };
for (const recovery of [false, true])
  for (const securitize of [false, true]) {
    let crises = 0,
      failures = 0,
      margin = 0,
      zero = 0;
    for (let seed = 301; seed <= 400; seed++) {
      const r = runNetwork({ ...config, seed, recovery, securitize });
      crises += Number(!!diagnoseNetwork(r).episode);
      failures += Number(r.ends.finance.failures > 0);
      margin += Number(r.frames.some((f) => f.finance.pool?.shortfall > 0));
      zero += Number(r.ends.output === 0);
    }
    console.log({ recovery, securitize, crises, failures, margin, zero });
  }
