# SPDX-License-Identifier: MPL-2.0
"""Illustrative expected contribution in CAD under uncertain conversion rates."""
import json
from dataclasses import asdict

from simstack import compare


def draw(rng):
    return rng.randint(800, 1500), rng.uniform(0.02, 0.08)


def campaign(traffic, conversion, cost):
    def profit(state):
        visitors, rate = state
        return visitors * traffic * min(1, rate * conversion) * 120 - 4000 - cost
    return profit


if __name__ == "__main__":
    results = compare(draw, {
        "current": campaign(1, 1, 0),
        "new_page": campaign(1, 1.2, 1000),
        "extra_ads": campaign(1.35, 1, 2200),
    }, baseline="current", goal=2000)
    print(json.dumps({k: asdict(v) for k, v in results.items()}, indent=2))
