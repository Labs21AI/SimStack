// SPDX-License-Identifier: MPL-2.0
import { runNetwork, diagnoseNetwork } from "../core/index.mjs";
import c from "./network.json" with { type: "json" };
for (const recovery of [false, true]) {
  let fail = 0,
    zero = 0,
    back = 0,
    entered = 0,
    crises = 0;
  for (let seed = 201; seed <= 300; seed++) {
    let r = runNetwork({ ...c, seed, recovery }),
      d = diagnoseNetwork(r);
    fail += Number(d.failures > 0);
    zero += Number(!d.final);
    entered += Number(r.frames.some((f) => f.firms.some((n) => n.entered)));
    if (d.episode) {
      crises++;
      back += Number(
        r.frames.slice(-4).every((f) => f.output >= 0.95 * r.frames[d.episode.peak - 1].output) &&
          d.episode.confirmed <= 60,
      );
    }
  }
  console.log({ recovery, fail, zero, back, entered, crises });
}
