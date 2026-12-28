# Capacity lab

Open builder/SimStack.html and choose Capacity lab. Select freight hubs, compute clusters or repair crews, edit individual workloads and inspect peak queues. Changing presets replaces the inputs. Save runs with Export run. For custom names and up to 32 sites edit examples/capacity.json and run the CLI.

    node core/cli.mjs run examples/capacity.json --summary
    node examples/recovery-study.mjs

Call runCapacity(config) in JavaScript or request capacity through MCP. Every step, each site receives fixed arrivals, processes up to its throughput and remaining endurance, and queues excess. Reaching endurance takes the site offline for the next repair steps. A shared backup serves pending work proportionally using integer largest remainders, breaking ties by list order. Each arrival is completed once or carried forward. All sites must use the same interchangeable work units. This is a deterministic workload model without travel times or external disruptions.

## Financial application

The same shareCapacity(requests, available) function distributes extra underwriting capacity in the optional network-1 recovery mode. Toggle Backup lenders and new firms in Financial network or add "recovery":true to examples/network.json. Lenders with offers above 80% can provide up to 30% additional payroll capacity each. After two failed quarters an external pool funds a payroll-only bridge per failed lender at one capital buffer per bridge. The reserve starts with four buffers. Failed mortgage books stay frozen. This is replacement underwriting, not a legal resolution process or transfer of legacy debt.

A debt-free vacant lease can take a new operator after two quarters with a 60% payroll offer and at least $6,800 household savings. Households invest $3,400. Ownership is carried at cost and the site retains its ledger identity. Production must still find buyers.

Across seeds 201–300 for 64 quarters the original rules produced 47 qualifying crises and 43 zero-output endings. With support enabled, 27 qualified, none ended at zero and 17 of the 27 held at least 95% of housing-peak-quarter production throughout the last four quarters after confirmation. No successors entered in these runs. The higher-rent regression fixture exercises entry. This comparison bundles multiple changes and uses external resources. It cannot establish unaided recovery.
