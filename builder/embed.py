# SPDX-License-Identifier: MPL-2.0
"""Refresh or verify the offline engine copy without an npm build."""
import sys
import json
from pathlib import Path
from textwrap import indent

page = Path(__file__).with_name("SimStack.html")
html = page.read_text(encoding="utf8")
start = html.index("    // BEGIN EMBEDDED ENGINE\n") + len("    // BEGIN EMBEDDED ENGINE\n")
end = html.index("    // END EMBEDDED ENGINE\n")
parts = []
for module in ("numeric", "agents", "world", "population", "draft", "experiments", "queue", "social", "conversation", "ledger", "economy", "cycle", "capacity", "network", "crisis", "graph", "timelines", "drivers", "modules", "search", "futures", "persistence", "calibration", "autopilot", "replay", "robust", "ramp", "hierarchy"):
    code = (page.parent.parent / "core" / f"{module}.mjs").read_text(encoding="utf8")
    # Modules use single-line imports and named export lists only.
    parts.extend(line for line in code.splitlines(keepends=True)
                 if not line.startswith(("import ", "export {", "// SPDX-")))
updated = html[:start] + indent("".join(parts), "    ") + html[end:]
for variable, sample in [("districtExample", "economy"), ("cycleExample", "cycle"), ("networkExample", "network"), ("capacityExample","capacity"), ("fulfillmentExample","fulfillment"), ("waterExample","water"), ("attentionExample","attention"), ("resupplyExample","resupply"), ("burstsExample","bursts"), ("timelineExample","timelines"), ("catchmentExample","catchment"), ("villageExample","village"), ("publisherExample","publisher"), ("islandsExample","islands")]:
    prefix = f"    const {variable} = "
    i = updated.index(prefix) + len(prefix)
    j = updated.index(";\n", i)
    fixture = (page.parent.parent / f"examples/{sample}.json").read_text(encoding="utf8")
    updated = updated[:i] + json.dumps(json.loads(fixture)).replace("<", "\\u003c") + updated[j:]
prefix = "    const historicalExamples = "
i = updated.index(prefix) + len(prefix)
j = updated.index(";\n", i)
fixtures = [json.loads((page.parent.parent / "examples" / "history" / (key+".json")).read_text())
            for key in ["ENPLANE", "MRTSSM7225USN", "HOUSTNSA", "IPG2211N"]]
updated = updated[:i] + json.dumps(fixtures).replace("<","\\u003c") + updated[j:]
if "--check" in sys.argv:
    if html != updated:
        raise SystemExit("Run python builder/embed.py to refresh the embedded engine")
else:
    page.write_text(updated, encoding="utf8")
