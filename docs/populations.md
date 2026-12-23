# Populations and competing preferences

Run `node core/cli.mjs run examples/commuters.json --summary` or select **People** in the editor.
With seed 42, 10,000 people request one seat in each of 14 rounds. There are 10,000
seats per round, yet 10,564 of 140,000 requests go unserved because choices are uneven.
These are repeated requests, not distinct people.

Call `runPopulation(config, {inspect:26})` to follow person 27 (zero-based API).
The dense loop keeps one directed peer per person, one price weight, stable tastes and
a separate rejection memory per option. Each agent minimizes

    minutes + weight × price + taste + penalty − peer bonus

Price-first agents sample weights from [6,10), others from [0.75,1.25). Taste is uniform
on [0,10). Following the peer's previous choice earns the bonus, even if they missed a
seat. Simultaneous choices resolve exact ties in option order. A seeded shuffle allocates
places. Rejections add 30 to that option's penalty after existing penalties decay by
the configured retention factor. Results include requests, accepted counts, fees paid,
switches, group statistics and a single person's trace. No real user data or LLM calls.

The example JSON is the full population-1 contract. Integer limits are 2–100,000 people,
1–100 rounds, 2–6 named options and 12 million person-round-option evaluations. The
price-first share and retention use percentages, influence 0–60 minutes, seed unsigned
32-bit. Each option has 0–1,440 minutes, 0–10,000 price and 0–100,000 places.
Changing the number of options or people changes random draw alignment.
