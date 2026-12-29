# SPDX-License-Identifier: MPL-2.0
"""Paired Monte Carlo comparisons with a shared draw for each trial."""

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from math import isfinite
from random import Random
from statistics import fmean, stdev
from typing import TypeVar

State = TypeVar("State")


@dataclass(frozen=True)
class Result:
    mean: float
    p10: float
    p90: float
    goal_rate: float
    mean_lift: float
    lift_standard_error: float
    win_rate: float


def _number(value: float, name: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not isfinite(value):
        raise ValueError(f"{name} must be a finite number")
    return float(value)


def compare(
    draw: Callable[[Random], State],
    strategies: Mapping[str, Callable[[State], float]],
    *,
    baseline: str,
    goal: float,
    runs: int = 10_000,
    seed: int = 42,
) -> dict[str, Result]:
    """Maximize a numeric outcome. Strategies must treat the shared state as immutable."""
    if type(runs) is not int or runs < 2:
        raise ValueError("runs must be an integer >= 2")
    if type(seed) is not int:
        raise ValueError("seed must be an integer")
    if baseline not in strategies:
        raise ValueError("baseline must name a strategy")
    goal = _number(goal, "goal")
    rng = Random(seed)
    scores = {name: [] for name in strategies}
    for trial in range(runs):
        state = draw(rng)
        for name, evaluate in strategies.items():
            scores[name].append(_number(evaluate(state), f"{name} at trial {trial}"))

    results = {}
    for name, values in scores.items():
        changes = [a - b for a, b in zip(values, scores[baseline])]
        ordered = sorted(values)
        results[name] = Result(
            mean=fmean(values),
            p10=ordered[(runs - 1) // 10],
            p90=ordered[(9 * runs - 1) // 10],
            goal_rate=sum(v >= goal for v in values) / runs,
            mean_lift=fmean(changes),
            lift_standard_error=stdev(changes) / runs**0.5,
            win_rate=sum(d > 0 for d in changes) / runs,
        )
    return results
