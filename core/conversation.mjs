// SPDX-License-Identifier: MPL-2.0
import { validateGraph, runGraph } from "./graph.mjs";
import { draftEnvelope, draftPrompt, parseDraft } from "./draft.mjs";
import { queueJobs, runQueue } from "./queue.mjs";
import { validateSocial, runSocial } from "./social.mjs";
import { validatePopulation, runPopulation } from "./population.mjs";
import { runWorldModel } from "./world.mjs";
import { execute, worldModel } from "./numeric.mjs";

function checkFields(record, keys) {
  if (
    !record ||
    typeof record !== "object" ||
    Array.isArray(record) ||
    Object.keys(record).some((key) => !keys.split(" ").includes(key))
  )
    throw Error("Unexpected model fields.");
}
function parseProposal(data) {
  const envelope = draftEnvelope(data);
  const { model } = envelope;
  switch (model.version) {
    case "graph-1":
      validateGraph(model);
      break;
    case "queue-1":
      queueJobs(model);
      break;
    case "social-1":
      validateSocial(model);
      break;
    case "population-1":
      checkFields(model, "version name people steps seed budgetShare influence memory options");
      validatePopulation(model);
      for (const o of model.options) checkFields(o, "name price minutes capacity");
      break;
    case "world-1":
      checkFields(model, "version name item unit steps policy nodes links");
      if (model.policy !== undefined && !["fixed", "adaptive"].includes(model.policy))
        throw Error("Choose fixed or adaptive routing.");
      worldModel(model);
      for (const n of model.nodes) checkFields(n, "id label role stock rate");
      for (const l of model.links) checkFields(l, "from to limit stop length");
      break;
    default:
      return parseDraft(JSON.stringify(data));
  }
  return envelope;
}
function snapshotProposal(draft) {
  const { model, result } = draft;
  switch (model.version) {
    case "queue-1":
      return { measure: "Mean wait (min)", value: result.meanWait };
    case "social-1":
      return { measure: "People reached", value: result.reached };
    case "population-1":
      return { measure: "Requests served", value: result.served };
    case "world-1":
      return { measure: "Delivered " + model.item, value: result.delivered };
    default:
      return { measure: "Mean final " + model.metric, value: result.mean };
  }
}
function conversationPrompt(state, message) {
  if (typeof message !== "string" || !message.trim() || message.length > 2000)
    throw Error("Write a message of up to 2,000 characters.");
  const context = {
    history: (state.history ?? []).slice(-8),
    draft: state.draft ?? null,
    result: state.result ?? null,
    baseline: state.baseline ?? null,
    message: message.trim(),
  };
  const prompt = `You help build SimStack simulations. Respond with JSON only, no code or markdown.
Return {"reply":"one short question or explanation"} when essential information is missing or answering a question.
Otherwise return {"reply":"short explanation of changes","draft":{"assumptions":["..."],"model":{...}}}.
Use the latest draft and preserve unchanged settings. Give complete replacements. Label invented inputs. Never invent measured results. Result is a local run summary for the current draft only.
Use the same model version when revising unless the user switches domains. A pinned baseline is a separate reference. Never claim a single comparison proves causation. Give 1–8 short assumptions with every draft. Pick one of these model shapes:
For World graph or custom entities, feedback, shared stocks and threshold rules across domains use graph-1. Example {"version":"graph-1","steps":12,"entities":[{"id":"lake","name":"Lake","x":5,"y":50,"attributes":{"water":100}},{"id":"town","name":"Town","x":90,"y":50,"attributes":{"water":0}}],"rules":[{"from":"lake","to":"town","kind":"transfer","attribute":"water","amount":7,"watch":"water","minimum":10}]}.
Use these exact fields. Prefer 2–6 entities and at most 12 rules. Keep IDs and attributes stable across revisions. Unique entity IDs and attribute keys start with a letter then letters, digits or underscores, max 32 ASCII chars. Names 1–48 characters. Space entities apart using integer positions 0–100. Each has 1–8 nonnegative integer attributes up to 10 million. Steps 1–365. A rule runs each step if source watch opens at or above minimum (0–1 billion). transfer moves up to amount (integer 0–100000) between distinct entities with the same attribute. increase creates units on the target. decrease removes units there. For increase and decrease the source can equal the target. Earlier rules reserve first. Received units can be spent next step. For adaptive decisions add optional "goal":{"target":20,"memory":50} to a rule. Target is a desired closing quantity of the destination attribute (integer 0–10000000). Memory is the percentage of the previous drift estimate retained each step (integer 0–100, 100 disables learning). Amount is then a maximum. Use a decrease rule to reduce excess and increase or transfer to replenish. Keep fixed rules free of goal. Do not imply atomic recipes, probabilities or physics. State units and step duration in assumptions. Ask for clarification if rules cannot represent the request.
Social reach, independent exposure checks, one shared audience. Example model {"version":"social-1","scenario":"Launch","people":10000,"days":14,"start":1,"share":24,"discovery":1,"channels":{"Facebook":1,"Instagram":1.15,"TikTok":1.4},"seed":42}. People 1–1000000, days 1–90. Initial reach, reshare and daily discovery percentages 0–100 with one decimal. Include only requested channels. Other defaults X 1.25, WhatsApp 0.7, YouTube 0.85. Multipliers 0–5 with two decimals are illustrative. At most 30M people × days × channels. Scenario text does not affect probabilities.
People competing for capacity each round. Example model {"version":"population-1","name":"Commute","people":10000,"steps":14,"seed":42,"budgetShare":55,"influence":3,"memory":65,"options":[{"name":"Metro","price":4,"minutes":20,"capacity":5000},{"name":"Bus","price":2,"minutes":38,"capacity":3200}]}. Integers, 2–100000 people, 1–100 rounds, 2–6 options. Budget share and rejection memory are percentages. Peer influence 0–60 minutes. At most 12M people × rounds × options.
Connected world for logistics. Example model {"version":"world-1","name":"Shop","item":"orders","steps":7,"unit":"days","policy":"fixed","nodes":[{"id":"n0","label":"Demand","role":"input","stock":0,"rate":10},{"id":"n1","label":"Shop","role":"hub","stock":0,"rate":0},{"id":"n2","label":"Clients","role":"output","stock":0,"rate":0}],"links":[{"from":"n0","to":"n1","limit":10,"stop":0,"length":0},{"from":"n1","to":"n2","limit":8,"stop":0,"length":0}]}. Exactly input to hub to output. 3–12 nodes, up to 24 links. Unique short labels. Nonnegative integer limits and amounts. Stop and length give first outage step (1-based) and duration. Policy fixed or adaptive. Unit minutes, hours, days or months.
For deterministic queues with identical parallel servers, FIFO, minutes, use exactly {"assumptions":["Each customer needs five minutes"],"model":{"version":"queue-1","servers":2,"batches":[[0,30,2,5]]}}. Each batch is [first arrival minute,count,spacing minutes,service minutes]. Integers 0–1000000, positive count and service, max 100 servers, 100 batches, 20000 customers total. Results include peakWaiting, meanWait, p90Wait, finish and utilization fraction.
For other numerical scenarios apply these instructions to the draft field only:
${draftPrompt("See conversation below.")}
Conversation JSON: ${JSON.stringify(context)}`;
  if (new TextEncoder().encode(prompt).length > 48000)
    throw Error("Conversation too large. Start a new chat or shorten your message.");
  return prompt;
}
async function chatTurn(state, message, generate) {
  const raw = await generate(conversationPrompt(state, message));
  if (typeof raw !== "string" || raw.length > 32000) throw Error("Expected a short JSON reply.");
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw Error("Expected a JSON reply. Try a shorter request or check the pasted text.");
  }
  if (
    typeof data?.reply !== "string" ||
    !data.reply.trim() ||
    data.reply.length > 1500 ||
    Object.keys(data).some((k) => !["reply", "draft"].includes(k))
  )
    throw Error("Expected a short reply and optional draft.");
  const draft = data.draft == null ? state.draft : parseProposal(data.draft);
  return {
    history: [...(state.history ?? []), { user: message.trim(), assistant: data.reply }].slice(-8),
    draft,
    baseline: state.baseline,
    result: data.draft == null ? state.result : undefined,
  };
}
function previewProposal(draft) {
  const { model } = parseProposal(draft);
  if (model.version === "graph-1") return runGraph(model).ends;
  if (model.version === "queue-1") return runQueue(model).ends;
  if (model.version === "social-1") return runSocial(model).ends;
  if (model.version === "population-1") return runPopulation(model).ends;
  if (model.version === "world-1") return { delivered: runWorldModel(model).ends.delivered };
  const run = execute(model);
  return { metric: model.metric, ...run.path.at(-1) };
}
function comparePreviews(baseline, current) {
  const a = baseline.model,
    b = current.model;
  if (a.version !== b.version) return null;
  if (a.version === "graph-1") {
    if (a.steps !== b.steps) return null;
    const fields = (m) =>
      m.entities.flatMap((e) => Object.keys(e.attributes).map((k) => e.id + "." + k)).sort();
    const keys = fields(a);
    if (JSON.stringify(keys) !== JSON.stringify(fields(b))) return null;
    const attributes = keys.map((measure) => {
      const [id, key] = measure.split(".");
      const before = baseline.result.state[id][key],
        after = current.result.state[id][key];
      return { measure, before, after, delta: after - before };
    });
    return {
      measure: "Limited rule applications",
      before: baseline.result.limited,
      after: current.result.limited,
      delta: current.result.limited - baseline.result.limited,
      attributes,
    };
  }
  const first = snapshotProposal(baseline),
    second = snapshotProposal(current);
  if (
    a.version !== b.version ||
    first.measure !== second.measure ||
    ["people", "days", "steps", "unit", "seed", "runs"].some((k) => a[k] !== b[k])
  )
    return null;
  return {
    measure: first.measure,
    before: first.value,
    after: second.value,
    delta: second.value - first.value,
  };
}
export { parseProposal, comparePreviews, conversationPrompt, chatTurn, previewProposal };
