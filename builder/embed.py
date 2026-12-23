# SPDX-License-Identifier: MPL-2.0
"""Refresh or verify the offline engine copy without an npm build."""
import sys
from pathlib import Path
from textwrap import indent

page = Path(__file__).with_name("SimStack.html")
html = page.read_text(encoding="utf8")
engine = page.with_name("engine.mjs").read_text(encoding="utf8")
start = html.index("    // BEGIN EMBEDDED ENGINE\n") + len("    // BEGIN EMBEDDED ENGINE\n")
end = html.index("    // END EMBEDDED ENGINE\n")
code = engine.split("\n", 1)[1].split("export { compile, execute };")[0]
updated = html[:start] + indent(code, "    ") + html[end:]
if "--check" in sys.argv:
    if html != updated:
        raise SystemExit("Run python builder/embed.py to refresh the embedded engine")
else:
    page.write_text(updated, encoding="utf8")
