// SPDX-License-Identifier: MPL-2.0
import { draftEnvelope, draftPrompt, parseDraft } from "./draft.mjs";
import { queueJobs, runQueue } from "./queue.mjs";
import { execute } from "./numeric.mjs";

function parseProposal(data) {
  if (data?.model?.version === "queue-1") {
    queueJobs(data.model);
    return draftEnvelope(data);
  }
  return parseDraft(JSON.stringify(data));
}
function conversationPrompt(state, message) {
  if (typeof message !== "string" || !message.trim() || message.length > 2000)
    throw Error("Write a message of up to 2,000 characters.");
  const context = {
    history: (state.history ?? []).slice(-8),
    draft: state.draft ?? null,
    result: state.result ?? null,
    message: message.trim(),
  };
  const prompt = `You help build SimStack simulations. Respond with JSON only, no code or markdown.
Return {"reply":"one short question or explanation"} when essential information is missing or answering a question.
Otherwise return {"reply":"short explanation of changes","draft":{"assumptions":["..."],"model":{...}}}.
Use the latest draft and preserve unchanged settings. Give complete replacements. Label invented inputs. Never invent measured results. Result is a local run summary for the current draft only.
Choose one of two formats. For deterministic queues with identical parallel servers, FIFO, minutes, use exactly {"assumptions":["Each customer needs five minutes"],"model":{"version":"queue-1","servers":2,"batches":[[0,30,2,5]]}}. Each batch is [first arrival minute,count,spacing minutes,service minutes]. Integers 0–1000000, positive count and service, max 100 servers, 100 batches, 20000 customers total. Results include peakWaiting, meanWait, p90Wait, finish and utilization fraction.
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
    result: data.draft == null ? state.result : undefined,
  };
}
function previewProposal(draft) {
  const { model } = parseProposal(draft);
  if (model.version === "queue-1") return runQueue(model).ends;
  const run = execute(model);
  return { metric: model.metric, ...run.path.at(-1) };
}
export { conversationPrompt, chatTurn, previewProposal };
