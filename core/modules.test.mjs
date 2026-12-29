// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runModule, moduleCatalog, validateModule, instantiateModule } from "./index.mjs";
const sample = (name = "catchment") =>
  JSON.parse(readFileSync(new URL("../examples/" + name + ".json", import.meta.url)));
test("parameterized modules keep catalog templates independent", () => {
  const m = sample(),
    catalog = moduleCatalog([m, sample("publisher"), sample("village")]);
  const tuned = runModule(m, { pump: 5 });
  assert.equal(tuned.ends.state.tank.water, 120);
  assert.deepEqual(runModule(tuned.config), tuned);
  m.graph.rules.length = 0;
  assert.equal(runModule(catalog.get("catchment@1.0.0")).ends.state.tank.water, 260);
  assert.equal(runModule(catalog.get("publisher@1.0.0")).ends.state.community.members, 44);
  assert.throws(() => moduleCatalog([sample(), sample()]));
  assert.throws(() => instantiateModule(sample(), { rain: -1 }));
  assert.throws(() => instantiateModule(sample(), { unknown: 3 }));
});
test("reject unrecognized executable fields and broken module contracts", () => {
  for (const fn of [
    (m) => (m.script = "invalid"),
    (m) => (m.settings[0].rule = 88),
    (m) => (m.ports[0].entity = "missing"),
    (m) => (m.settings[1].key = "rain"),
    (m) => (m.id = "__proto__"),
    (m) => (m.graph.rules[0].callback = true),
    (m) => (m.release = "latest"),
  ]) {
    const m = sample();
    fn(m);
    assert.throws(() => validateModule(m));
  }
});
