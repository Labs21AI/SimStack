// SPDX-License-Identifier: MPL-2.0
import { compile } from "./numeric.mjs";
function draftPrompt(description) {
  if (typeof description !== "string" || !description.trim() || description.length > 2000)
    throw Error("Describe your scenario in 1–2,000 characters.");
  return `Create one SimStack model as JSON only. Never return code or markdown.
Use this shape, replacing all example assumptions:
{"assumptions":["Demand is uniform"],"model":{"version":1,"name":"Store","steps":12,"unit":"months","runs":100,"seed":42,"metric":"cash","states":[["cash",10000],["price",20]],"rules":[["add","cash","price * uniform(80,130) - 2000"],["event","cash","-500",3]]}}
Use only the keys shown. List 1 to 8 explicit assumptions, label invented values and units. Use 1–500 steps, unit steps/seconds/minutes/hours/days/months, 1–1000 runs. Use up to 20 uniquely named numeric states (letters then letters/digits/underscores, max length 24). Track one state. Rules execute in order every step: ["add",target,expression], ["set",target,expression], ["move",source,amount,destination], ["event",target,signedAmount,stepNumber]. Expressions are strings of at most 150 characters. Allowed: numbers, state names, tick (starts at 1), + - * /, comparisons, parentheses, min(a,b), max(a,b), if(test,yes,no), uniform(low,high). No other functions. Use no more than 40 rules. Keep total runs × steps × (states + rules) below 2 million.
User scenario: ${description.trim()}`;
}
function parseDraft(raw) {
  if (typeof raw !== "string" || raw.length > 32000)
    throw Error("Expected a JSON draft of up to 32,000 characters.");
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw Error("Expected JSON only. Remove any surrounding prose or code fences.");
  }
  const { assumptions, model } = draftEnvelope(data);
  const fields = ["version", "name", "steps", "unit", "runs", "seed", "metric", "states", "rules"];
  if (Object.keys(model).some((k) => !fields.includes(k))) throw Error("Unexpected draft fields.");
  compile(model);
  return { assumptions, model };
}
function draftEnvelope(data) {
  const { assumptions, model } = data ?? {};
  if (
    !Array.isArray(assumptions) ||
    assumptions.length < 1 ||
    assumptions.length > 8 ||
    assumptions.some((t) => typeof t !== "string" || !t.trim() || t.length > 500)
  )
    throw Error("Include 1–8 short assumptions.");
  if (!model || typeof model !== "object") throw Error("Missing model.");
  if (Object.keys(data).some((k) => !["assumptions", "model"].includes(k)))
    throw Error("Unexpected draft fields.");
  return { assumptions, model };
}
async function draftModel(description, generate) {
  return parseDraft(await generate(draftPrompt(description)));
}
export { draftEnvelope, draftPrompt, parseDraft, draftModel };
