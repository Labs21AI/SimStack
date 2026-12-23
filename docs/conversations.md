# Build a simulation in conversation

Run `python3 builder/launch.py` from a checkout (Windows users can run
`py builder/launch.py`). Keep the terminal open. Choose **Build with AI**,
enter an OpenAI API key in the password field and try this sequence.

1. Ask “I have two servers sharing one line. Thirty people arrive every two minutes starting at minute zero, one person per arrival. Each needs five minutes. Ten more arrive together at minute 30 and need four minutes each. How long do people wait?”
2. Check the assumptions and expand **Inspect model**. Click **Run preview**.
3. Ask “Keep arrivals and service unchanged. Try three servers instead.”
4. Run the revised model. Use **Undo turn** to return to the previous version.
   Use **Save model** to export just the model for replay.

The built-in **Try queue example** uses the same inputs without a key.
For the exact batches below, two servers give a 17 minute average wait
and three give 5.6 minutes. The queue assumes no breaks or abandonment.
Always check the actual inputs an assistant proposes.

For a numerical example ask “Start with $50,000 cash and monthly expenses
of $11,000. Receipts vary uniformly from $7,000 to $13,000. What is left
after 12 months?” Then ask for an extra $5,000 expense in month six.
**Replace Advanced model** overwrites the Advanced workspace with that
draft. Save existing work first. Advanced edits are separate from chat.
Use **Experiments** in Advanced to vary inputs. Chat also supports Social reach, People and Connected world.

## Compare an edit to a baseline

1. Open any visual editor. In **Build with AI**, choose **Copy from**
   for that workspace. This starts a fresh conversation with a local
   copy of the model. An existing pinned baseline stays in place.
2. Choose **Run preview**, then **Pin baseline**. Ask for one change.
   For instance, in a connected world ask to switch from fixed to
   adaptive routing while keeping all capacities and outages unchanged.
3. Run the revision. Inspect the inputs that changed and the signed
   difference (current minus baseline). For wait times, lower is better.
   Choose **Save comparison** for JSON containing both models, summaries
   and the input differences. The export includes model context.
4. Use **Replace** to move the draft into the matching editor.
   Save work in that editor first. Queues run within chat and the CLI.
   To compare without an assistant, edit the model in its workspace and
   copy it back into chat while the baseline is pinned.

Comparison requires the same model type, output measure, horizon, units,
audience size, trial count and seed where applicable. Other inputs can
change together. Check that the two scenarios answer the same question.
The difference describes two runs and cannot establish causality.

### Try a social comparison without an API key

Select **Try social comparison** in a new chat. The initial example
uses 10,000 people, 14 days and a seed of 42. Facebook, Instagram and
TikTok together reach 6,485 simulated people. Removing TikTok leaves
3,906. Weights are illustrative. The model uses a shared population
and randomized exposure checks. It has no measured audience data or
platform-specific engagement history. Channel changes can also change
which random draws are used.

Run `node core/cli.mjs run examples/reach.json --summary` to replay the
baseline. The JS API exposes `runSocial(model)` and the MCP sample is
named `reach`. Full reports include daily cumulative reach, first contacts
by channel and the input configuration. First contacts exclude day zero.

## What leaves the browser

Direct chat uses the local Python launcher. Each Send passes the key to
the launcher for an OpenAI request. The assistant receives modeling
instructions, up to eight recent message pairs, the latest chat draft,
its preview summary if available, any pinned baseline and the new message.
Copied model data can include scenario context. Provider charges
and data policies apply. Avoid sensitive information. Put keys only in
the password field. The app keeps the key in that field while the dialog
is open and clears it on close or New chat. Closing the dialog keeps
the conversation in tab memory. New chat or reload clears it.

The standalone HTML works without a launcher. Use **Show prompt** in the
manual section, copy it into your preferred assistant and paste the JSON
reply into **Use reply**. Inspect the prompt before sharing it.
Running a preview is local. A new draft invalidates the old preview.
Invalid responses leave the previous draft available.

## Integrate your own provider

From a Node ES module in the project root, supply a callback that returns
a JSON string. Keep credentials outside the conversation object.

```js
import { chatTurn, previewProposal } from "./core/index.mjs";

export async function ask(state, message, generate) {
  const next = await chatTurn(state, message, generate);
  // Show next.history.at(-1).assistant and review next.draft before running.
  return next;
}

export function runReviewed(state) {
  return { ...state, result: previewProposal(state.draft) };
}
```

## Replay a queue

Run `node core/cli.mjs run examples/queue.json --summary`. Omit
`--summary` for arrival, server, start, wait and finish per job.
Times are integer minutes. Each batch is [first arrival, count, spacing,
service duration]. The example uses [[0,30,2,5],[30,10,0,4]].
Ties follow input order. Each arrival takes the earliest available
server, breaking ties by lowest server number. Service starts at the
same minute as a departure if possible. Peak waiting excludes customers
already in service. Utilization divides busy minutes by available
server minutes between first arrival and final completion.
Limits are 100 servers, 100 batches and 20,000 customers.
