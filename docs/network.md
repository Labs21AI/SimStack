# Financial network

Open builder/SimStack.html → Economy → Financial network. Drag the quarter slider, jump to a failure or export the whole run. Replay exported JSON with the same CLI command as the example.

    node core/cli.mjs run examples/network.json --summary

JS exposes runNetwork(config) from core/index.mjs. MCP clients can request the network example and pass it to simstack_run. This is an optional extension of [business cycles](cycles.md).

## What moves each quarter

1. The seed initializes four books of 100 mortgage slots and starting factory inventory. Subsequent choices are deterministic. Rate policy smooths a response to collateral values and employment. Housing moves toward affordability with momentum and pressure from last quarter's foreclosures. Prices stay between 10 and 350, moving at most 20% per quarter.
2. Underwater loans default when a stress score combining leverage, payment burden, employment and borrower fragility exceeds 1.08. Recovery is 78% of collateral. Loans amortize 0.5% per quarter and mature at age 20. Vacated slots can refinance immediately when prior bank credit exceeds 50%. Each loan has weight 1/100 in its bank. Net earnings rebuild up to 0.12 buffer units per quarter.
3. Zero or negative capital closes a bank. Each failed bank passes its deficit up to the face of its junior liability to the next bank in a ring. Additional failures are resolved in waves. Each bank resolves once. A later hit to an already failed estate stays there. Residual deficits are external. The engine reconciles every claim and capital movement.
4. Funding shrinks with capital. Backstop replaces a share of lost funding subject to a solvency cap. Each lender gates a different firm's payroll line. The pooled payroll cash ledger remains separate from the normalized mortgage book. No mortgage dollars are credited to households. Firms service debt before rent, which flows to households. A missed lease payment with no inventory closes the firm permanently. Outstanding payroll claims remain on the books. Jobs feed back into next quarter's housing risk.

## Limits

Seed 7 was chosen from exploratory seeds 1–40 to illustrate secondary failures. Seed 1 stays solvent. Momentum 82% is deliberately near a transition. No dates or forced failures enter the rules. The deterministic policy and momentum loop itself can amplify oscillations. Try disabling adaptive rates, setting exposure to zero or unlinking payroll. The latter keeps bank credit in housing affordability.

No replacement lenders, business entry, securitization market, depositor runs or bank recapitalization. Permanent closures amplify losses. These synthetic paths cannot estimate historical odds or GDP. The [Federal Reserve account](https://www.federalreserve.gov/monetarypolicy/mpr_20080227_part2.htm) gives context for mortgage and funding stress.
