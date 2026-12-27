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

## Inspect a company's books

Choose **Harbour Works**, keep the 14-day delay and set **Credit limit** to
7200. Recalculate, then compare day 14 and day 30. Select **Daily journal**
to see debits and credits. **Export ledger** includes the model, opening
entries on day zero, daily balances, the payments and the complete journal.
The CLI can replay the export from its config field.

| Facility limit | Day 14 retail receipts | Day 30 retail receipts | Day 30 wages owed | Day 30 loan |
| ---: | ---: | ---: | ---: | ---: |
| $0 | $3,000 | $15,000 | $4,000 | $0 |
| $3,500 | $5,625 | $17,625 | $500 | $3,500 |
| $7,200 | $8,400 | $18,000 | $0 | $4,000 |

In all three runs the supplier has $14,000 in receivables and $10,000 in
equity on day 30. Credit shifts who is owed money. The buyer still pays late
relative to the immediate-payment scenario, but within its agreed terms.

### Accounting conventions

Every top-level entity keeps separate books. Departments share their owner's
balance sheet. The internal payroll budget tracks a transfer target only.
External flows represent services consumed when accrued. Each accrual books
an expense and payable for the payer and a receivable and income for the
recipient. Payment reduces both claims and transfers cash. Expenses and
income accumulate from day one. Equity includes opening capital and net income.

An optional credit object specifies lender and borrower leaf IDs, the funded
flow ID and a whole limit. These leaves must have different owners. Before
that flow settles, the lender transfers the smallest of the shortage, unused
limit and its own available cash. After all flows, the borrower uses any
cash left in that leaf to repay principal. The line revolves at zero interest
with no maturity, fees, default or deposit creation. Other departments' cash
is unavailable unless routed to the borrower. This is one facility per model.

Daily checks reconcile the balance sheet equation, each owner's cash,
unsettled claims on external flows and both sides of the loan. A successful
check establishes internal consistency only. Inventory accounting, taxation,
depreciation and asset revaluation are outside this model.
