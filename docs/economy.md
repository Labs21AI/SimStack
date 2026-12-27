# Economy explorer

Open builder/SimStack.html and choose **Economy**. The Harbour district example
starts on day 14. Select **Harbour Works** to inspect Sales, Treasury and
Payroll. Change the invoice delay to zero and choose **Recalculate**.
Use the district name to zoom out. Day 14 retail receipts rise from $3,000
to $8,400. Move the day slider to inspect any other closing snapshot.

The example is synthetic. Daily sales are $1,000 even when workers go unpaid.
The buyer starts with $30,000 and pays after 14 days. Treasury starts with
$4,000 and funds $800 of daily payroll. Households spend 75% of wages
received. The payroll budget is an internal transfer target. Adding its
shortfall to wages owed would count the same funding gap twice.

## Build a graph

Start with [economy.json](../examples/economy.json). Edit JSON to change
the structure and import it with **Import JSON**. The editor changes values
and replays from day one. Reopening or importing establishes a new baseline.
Save the model before reloading the page.

- Use version `economy-1`, a name, 1–365 days, nested entities and ordered flows.
- Use up to 100 entities across six levels. Each has an id, a name and either
  opening cash or a nonempty children array. Only leaves can transfer funds.
  Each parent shows the sum of its children. Zooming changes the view only.
- Use up to 100 flows. Each has an id, name, from and to. IDs start with a
  lowercase letter and use up to 32 lowercase letters, digits and underscores.
- A daily flow creates a fixed obligation each day. An optional delay postpones
  its due date by that many days. A source flow uses a whole percent of the
  actual earlier payment into the sender that day, rounded down.
- Order matters. Earlier transfers have priority and receipts are immediately
  available. Unpaid amounts carry forward. All amounts are whole units of
  one currency displayed as dollars. Opening and daily amounts are capped
  at one billion per entry.

Run `node core/cli.mjs run examples/economy.json --summary` or omit
`--summary` for daily frames. Use `runEconomy(config)` in JavaScript or
request the `economy` example through MCP and pass it to `simstack_run`.
This model is deterministic. It does not estimate feedback on production,
employment or demand beyond the configured transfers.
