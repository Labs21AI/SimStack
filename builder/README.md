# Simulation builder

[Download the standalone app](SimStack.html)
by selecting **Download raw file**, or open **SimStack.html** directly from the checked-out branch.
It works offline without dependencies. Select **Run simulation** for a 10,000-person example.

1. Pick a template or edit the title and context with the pencil button.
2. Drag platform blocks onto the map or tap them to toggle. The gear on a block changes
   its reach multiplier. All default rates and multipliers are synthetic.
3. Choose population, duration, initial exposure, daily reshare chance and discovery.
   The local guard caps population × days × channels at 30 million checks.
4. Run again after changing a block to see the difference from the last comparable
   run. Export JSON to keep inputs and daily counts. Refresh resets the workspace.

## What a run means

The browser runs a discrete-time exposure model in JavaScript, independent of
the Python paired Monte Carlo API. It represents people as exchangeable trials,
without identities, follower graphs, posts or individual AI calls.

For N users, initialize fresh contacts to round(N × initial reach). Each day,
each remaining person tries channels in shuffled order until one succeeds.
Channel probability is min(1, multiplier × (discovery + reshare × yesterday's fresh / N)).
Rates are fractions here. Only the first success counts. Day zero is unattributed.
This assumes universal platform membership and no repeated exposures.
The seed replays a configuration. Different numbers of channels change the random
stream, so a difference between two sample paths is not a causal estimate.
Scenario text is descriptive and does not change these probabilities.

## Optional OpenAI analysis

From the repository root, run `python3 builder/launch.py` (Windows: `py builder/launch.py`).
This opens a loopback-only app. Run a scenario, click **AI analysis**, then enter
your own OpenAI API key. The launcher sends one request to the Responses API
using gpt-4.1-mini. It includes scenario text and aggregate run data.
Provider billing and data policies apply. Avoid sensitive inputs.
The app does not store credentials or include them in exports. Keep the terminal
open during use and stop with Ctrl+C. Do not expose the launcher to a network.

## Browser checks

Install Playwright in a test environment with `python -m pip install playwright`,
then `python -m playwright install chromium` and `python builder/check_browser.py`.
The AI call is mocked. No key or paid API request is required.
