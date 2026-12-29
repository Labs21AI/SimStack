// SPDX-License-Identifier: MPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { draftModel, parseDraft, execute } from "./index.mjs";
const raw = readFileSync(new URL("../examples/draft.json", import.meta.url), "utf8");
test("provider callback returns inspectable rules without execution", async () => {
  const draft = await draftModel("annual budget", async (prompt) => {
    assert.match(prompt, /annual budget/);
    return raw;
  });
  assert.equal(execute(draft.model).path.length, 13);
  assert.equal(draft.assumptions.length, 3);
});
test("reject unsupported fields, scripts, missing assumptions and oversized drafts", () => {
  for (const x of [
    raw.replace('expenses"]', 'foo()"]'),
    raw.replace('"steps"', '"url":"x","steps"'),
    "null",
    "",
    raw.repeat(300),
    JSON.stringify({ model: JSON.parse(raw).model }),
  ])
    assert.throws(() => parseDraft(x));
});
