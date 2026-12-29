# Optional mortgage protection and dealer funding

Use Economy → Financial network → Pool mortgage risk, or set the network-1 boolean securitize to true. The default remains off. Run the matched study with Node 22 or newer.

    node examples/pool-study.mjs

A synthetic pool covers half of realized mortgage losses, rounded down to 0.0001 normalized units per bank, up to remaining protection. Banks retain the rest. Losses exhaust junior (8), middle (12) and senior (120) balances in order. If protection runs short, allocation to banks is proportional. The chart reports bank losses after protection. The inspector shows gross losses too.

A single dealer holds the junior layer, initially borrowing 6 with 1 cash. Each quarter its collateral haircut starts at 25%, rises with current pool losses and caps at 80%. The dealer repays margin calls from cash. A remaining shortfall reduces each bank's wholesale funding by the shortfall divided by initial dealer debt. This shared response is an assumption. Outstanding calls are remeasured each quarter and do not compound. No market clearing, trading, interest payments or replenishment of capital is modeled. This represents loss protection and collateral stress, not an issuance and trading system.

## Matched runs

Seeds 301–400, 64 quarters per configuration. Counts are runs out of 100. The diagnostic uses net bank losses.

| Backup lenders and entry | Pool | Full crisis sequence | Any bank failure | Dealer shortfall | Zero final output |
|---|---|---:|---:|---:|---:|
| Off | Off | 54 | 54 | 0 | 42 |
| Off | On | 65 | 65 | 95 | 61 |
| On | Off | 30 | 36 | 0 | 0 |
| On | On | 65 | 65 | 95 | 0 |

The pool simultaneously transfers losses and introduces common funding pressure. The experiment does not isolate these two effects. The extreme shortfall frequency is sensitive to the stylized leverage and uniform funding response. These numbers describe the model only.
