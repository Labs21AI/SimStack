# Contributing

External code, documentation and example submissions are paused. Please share
feedback without patches or confidential information. The [draft CLA](docs/CLA-DRAFT.md)
cannot be signed or accepted in its current form.

Before accepting any external contribution, a maintainer must confirm a signed
agreement covering the actual rights holder and contribution. Record the agreement
version, date, contributor identity, employer authorization if needed and
commit identifiers in a private register. Keep personal records out of Git.
Hold the merge if any rights are unclear. This is a manual gate.

For internal changes, add an MPL-2.0 SPDX identifier to source files, document
model assumptions and run the README checks. Keep inputs synthetic.

For local experiments see the [extension guide](docs/runtime.md). To share feedback,
[open a model issue](https://github.com/Labs21AI/SimStack/issues/new?template=model-feedback.md)
with synthetic values and the observed behavior.

## Builder design

Keep the first run obvious. A new user should see the question, a working
example and one primary action. Put specialized tools in the workspace chooser
or beside the object they affect. When adding a control, explain which decision
it helps someone make and check whether an existing control can serve that need.
Preserve access to advanced workflows and verify the first run on a phone.
