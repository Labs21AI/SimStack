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
Use **Experiments** in Advanced to vary inputs. Chat currently creates
numeric models and queues. People, Social reach and Connected world
remain available independently.

## What leaves the browser

Direct chat uses the local Python launcher. Each Send passes the key to
the launcher for an OpenAI request. The assistant receives modeling
instructions, up to eight recent message pairs, the latest chat draft,
its preview summary if available and the new message. Provider charges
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
