# SPDX-License-Identifier: MPL-2.0
import random
import unittest

from simstack import compare


class TestCompare(unittest.TestCase):
    def test_exact_distribution(self):
        draws = iter(range(1, 11))
        r = compare(lambda rng: next(draws), {"a": float}, baseline="a", goal=6, runs=10)["a"]
        self.assertEqual((r.mean, r.p10, r.p90, r.goal_rate), (5.5, 1, 9, 0.5))
        self.assertEqual((r.mean_lift, r.win_rate, r.lift_standard_error), (0, 0, 0))

    def test_shared_draw_and_replay(self):
        before = random.getstate()
        strategies = {"better": lambda x: x + 5, "base": float}
        def run(options):
            return compare(lambda rng: rng.randint(-50, 50), options,
                           baseline="base", goal=0, runs=100, seed=12)
        result = run(strategies)
        self.assertEqual(result, run(dict(reversed(strategies.items()))))
        self.assertEqual(before, random.getstate())
        r = result["better"]
        self.assertEqual((r.mean_lift, r.win_rate, r.lift_standard_error), (5, 1, 0))

    def test_paired_error(self):
        states = iter([-1, 1])
        r = compare(lambda rng: next(states), {"a": float, "b": lambda x: 0},
                    baseline="b", goal=0, runs=2)["a"]
        self.assertAlmostEqual(r.lift_standard_error, 1)
        self.assertEqual(r.win_rate, 0.5)

    def test_bad_options(self):
        for override in ({"goal": float("nan")}, {"baseline": "missing"},
                         {"seed": None}, {"runs": 1}, {"runs": 2.5}):
            with self.subTest(override=override), self.assertRaises(ValueError):
                compare(lambda rng: 1, {"a": float},
                        **({"baseline": "a", "goal": 1} | override))

    def test_invalid_scores(self):
        for value in (True, float("inf"), float("nan"), None):
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, "a at trial 0"):
                compare(lambda rng: value, {"a": lambda x: x}, baseline="a", goal=0)
