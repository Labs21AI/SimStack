# Use SimStack from an MCP assistant

This optional local server connects an assistant to the simulation runtime over
standard input and output. It uses the assistant's existing conversation.
The server itself makes no model requests and needs no API key. Your client
may share tool inputs and outputs with its model provider.

From the repository root use Node.js 22 and run

```sh
npm ci --prefix mcp --ignore-scripts
npm test --prefix mcp
```

In a client that supports local stdio servers, use the following configuration.
Replace the example path with the absolute path to your checkout. If the
client cannot find Node, use its absolute executable path as the command.

```json
{
  "mcpServers": {
    "simstack": {
      "command": "node",
      "args": ["/absolute/path/to/SimStack/mcp/server.mjs"]
    }
  }
}
```

Start a new conversation with the tools enabled and try this prompt.

> Load the SimStack queue example. Explain the arrival assumptions and ask
> me what to change. Run the baseline and compare it with three servers
> while keeping arrivals identical. Report average and P90 wait in minutes.

The bundled example moves from 17 to 5.6 minutes on average and from
32 to 12 minutes at P90. The model has no service costs, so calculating
whether the extra server pays for itself requires more assumptions.

| Tool | Input | Output |
| --- | --- | --- |
| simstack_example | name from islands, catchment, village, publisher, timelines, resupply, water, attention, fulfillment, capacity, network, cycle, economy, reach, queue, draft, commuters, dispatch, staffing | Next tool and editable arguments |
| simstack_run | model | Summary for mortgage contagion, business cycles, nested economies, social reach, a queue, numeric model, population or connected world |
| simstack_explain | timelines model, optional zero-based branch and step | Ranked contributions and interactions for the selected outcome |
| simstack_compare | model from timelines, dispatch or resupply | Final differences for timelines.  Delivery comparison for connected worlds or target gaps per agent for graphs with goals |
| simstack_experiment | spec from staffing or another numeric experiment | Five leading choices at most, sensitivity and paired check |

Each call is independent. Pass the complete updated input on every call.
The server reads bundled examples at startup. Tools accept inline
JSON only and check a 64 KiB argument budget after parsing. Core simulation
limits still apply. Run as a local subprocess with a trusted client.
The server has no HTTP listener, file-writing tool or provider configuration.
Use the CLI for full traces or replay. For the browser workflow, see the
[conversation guide](../docs/conversations.md).
