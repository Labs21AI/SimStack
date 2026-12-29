# SPDX-License-Identifier: MPL-2.0
"""Run from the repo root. No remote models or network access."""
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
import sklearn
from sklearn.ensemble import ExtraTreesRegressor

def ratio(reference, assisted):
    total = reference.sum()
    return float(1 - assisted.sum() / total) if total else None

def evaluate(train, test, seed):
    def features(rows, assisted):
        inputs = []
        for row in rows:
            raw = row["features"]
            arrivals = np.array(raw[11:19]) + np.array(raw[23:31])
            shared = raw + [float(arrivals.sum()), float(arrivals.max()),
                            float(np.maximum(arrivals - 100, 0).sum())]
            inputs.append(shared + (row["projections"] if assisted else []))
        return np.array(inputs)

    y = np.array([r["actual"] for r in train])
    choices = {}
    for assisted, key in [(False, "plain"), (True, "assisted")]:
        model = ExtraTreesRegressor(n_estimators=64, min_samples_leaf=5,
                                    random_state=seed, n_jobs=1)
        model.fit(features(train, assisted), y[:, 0] - y[:, 1])
        choices[key] = (model.predict(features(test, assisted)) > 0).astype(int)
    choices["planner"] = np.argmin([r["projections"] for r in test], axis=1)
    choices["constant"] = np.full(len(test), y.sum(axis=0).argmin())
    result = {"count": len(test), "changed": int((choices["plain"] != choices["assisted"]).sum())}
    for condition in ["actual", "shifted"]:
        outcomes = np.array([r[condition] for r in test])
        losses = {k: outcomes[np.arange(len(test)), a] for k, a in choices.items()}
        plain, assisted = losses["plain"], losses["assisted"]
        rng = np.random.default_rng(47)
        sims = []
        for _ in range(2000):
            idx = rng.integers(0, len(test), len(test))
            sims.append(ratio(plain[idx], assisted[idx]))
        result[condition] = dict(total={k: int(v.sum()) for k, v in losses.items()},
                                 savings=ratio(plain, assisted),
                                 interval=np.quantile(sims, [.025, .975]).tolist(),
                                 better=int((assisted < plain).sum()),
                                 worse=int((assisted > plain).sum()))
    if "--rows" in sys.argv:
        result["audit"] = [dict(case=r["i"], actual=r["actual"], shifted=r["shifted"],
                                decisions={k: int(v[i]) for k, v in choices.items()})
                           for i, r in enumerate(test)]
    return result, choices

def main():
    source = Path(__file__).with_name("decision-data.mjs")
    rows = list(map(json.loads, subprocess.check_output(["node", str(source)], text=True).splitlines()))
    study = {}
    pooled = {k: np.zeros((1250, 2), dtype=np.int64) for k in ["actual", "shifted"]}
    for name in dict.fromkeys(r["name"] for r in rows):
        train, test = [[r for r in rows if r["name"] == name and r["group"] == group]
                       for group in ("train", "test")]
        assert len(train) == 1500 and len(test) == 1250
        assert all(r["shifted"] is None for r in train)
        study[name], choices = evaluate(train, test, 42)
        assert [r["i"] for r in test] == list(range(1250))
        for condition, totals in pooled.items():
            costs = np.array([r[condition] for r in test])
            for j, arm in enumerate(["plain", "assisted"]):
                totals[:, j] += costs[np.arange(1250), choices[arm]]
    combined = {}
    for condition, totals in pooled.items():
        rng = np.random.default_rng(47)
        paired = []
        for _ in range(2000):
            indices = rng.integers(0, len(totals), len(totals))
            paired.append(ratio(*totals[indices].T))
        combined[condition] = dict(savings=ratio(*totals.T), totals=totals.sum(axis=0).tolist(),
                                   interval=np.quantile(paired, [.025, .975]).tolist())
    print(json.dumps({"sklearn": sklearn.__version__, "numpy": np.__version__, "combined": combined, "study": study}, indent=2))

if __name__ == "__main__":
    main()
