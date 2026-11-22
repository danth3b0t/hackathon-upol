"""Split-sample check of the internal-trips factor (weekday): choose the factor on half A of the development
counters, score it on half B. Writes data/work/sim/calib-v/validation.json, which python -m evaluate geh
--validation embeds as geh.json meta.validation.

Candidates: fixed-route meso trials (demand.calibrate trials --root data/work/sim/calib-v) with internal trips
x1 / x1.5 / x2 and the other kinds x1. Half B is also scored on the DUA bases (uncalibrated base.json = x1,
base-wd.json = x2), which are what the app serves.

  uv run python -m evaluate.validate
"""
import gzip
import json
import sys

from . import PUBLIC, ROOT
from .__main__ import evaluate, load

TRIALS = ROOT / "data" / "work" / "sim" / "calib-v"
FACTORS = (1.0, 1.5, 2.0)


def counters(flow):
    meta = {**load(PUBLIC / "traffic" / "base.json")["meta"], "runId": "validation"}
    meta.pop("demandAdjustment", None)
    out = evaluate({"meta": meta, "edges": list(flow), "flow": list(flow.values())})["counters"]
    return [c for c in out if c["status"] == "scored"]


def site(c):
    return c["id"] if c["source"] == "enclod" else "invipo:" + c["id"].split(":")[1]


def share(cs, key):
    g = [x[key] for c in cs for x in c["hours"] if 6 <= x["h"] < 20 and x[key] is not None]
    return {"n": len(g), "counters": len(cs), "lt5Pct": round(100 * sum(v < 5 for v in g) / len(g), 1) if g else None}


def splits(cs):
    sites = sorted({site(c) for c in cs})
    a = {s for i, s in enumerate(sites) if i % 2 == 0}
    alt = ({c["id"] for c in cs if site(c) in a}, {c["id"] for c in cs if site(c) not in a})
    src = ({c["id"] for c in cs if c["source"] == "enclod"}, {c["id"] for c in cs if c["source"] == "invipo"})
    return {"alternate-sites A->B": alt, "alternate-sites B->A": alt[::-1],
            "EnCLOD->Invipo": src, "Invipo->EnCLOD": src[::-1]}


def main():
    trial = {}
    for f in FACTORS:
        with gzip.open(TRIALS / f"{f:g}-1-1-1" / "flow.json.gz", "rt") as fh:
            trial[f] = counters(json.load(fh))
    def flow_of(name):
        b = load(PUBLIC / "traffic" / name)
        return dict(zip(b["edges"], b["flow"], strict=True))
    dua = {1.0: counters(flow_of("base.json")), 2.0: counters(flow_of("base-wd.json"))}
    rows = []
    for name, (a, b) in splits(trial[1.0]).items():
        on = {f: [c for c in cs if c["id"] in a] for f, cs in trial.items()}
        fit = {f"{f:g}": share(cs, "gehCar")["lt5Pct"] for f, cs in on.items()}
        chosen = max(FACTORS, key=lambda f: (share(on[f], "gehCar")["lt5Pct"], -f))
        def held(src, f, b=b):
            cs = [c for c in src[f] if c["id"] in b]
            return {"car": share(cs, "gehCar"), "raw": share(cs, "geh")}
        rows.append({"split": name, "fitOnA": {"counters": len(a), "lt5PctCarByFactor": fit},
                     "chosenInternalFactor": chosen,
                     "holdoutB": {"counters": len(b),
                                  "trial": {"uncalibrated": held(trial, 1.0), "chosen": held(trial, chosen)},
                                  "dua": {"uncalibrated": held(dua, 1.0), "x2": held(dua, 2.0)}}})
    out = {"method": "Split-sample check of the internal-trips factor on weekday development counters: the factor "
                     "is chosen on half A (best cars-adjusted GEH < 5, 06-20 h, ties to the smaller factor) among "
                     "fixed-route meso trials with internal trips x1 / x1.5 / x2 (other trip kinds x1) and scored on "
                     "half B. Half B is also scored on the served DUA bases (x1 = uncalibrated aaf7bb610496, "
                     "x2 = base-wd 3f4694fdfde4). Sites: an EnCLOD cross-section, or all approaches of one Invipo "
                     "controller (kept in one half); alternate halves by sorted site id, and EnCLOD vs Invipo.",
           "caveats": [("same day type (ordinary weekdays) and the same reference periods as the fit; not an "
                        "out-of-time or event (closure) backtest"),
                       "halves are small (8-25 counters) and spatially mixed; neighbouring counters share traffic",
                       ("every split chose the largest candidate (x2), so the best factor may lie above the grid; "
                        "x2.5+ was not tried (earlier trials scaling more than internal demand gridlocked)"),
                       "the weekday departure profile was built from these same sensors (shape in-sample)",
                       "a 1-parameter choice over 3 candidates; fixed-route trials ignore route-choice feedback",
                       "the x2 shipped in base-wd was chosen on all 33 counters before this check",
                       ("signal plans differ: base-wd runs with signals off 23-05 (engine re-simulation), while the "
                        "fixed-route trials and the uncalibrated base.json keep signals on all night; the factor "
                        "choice rests on 06-20 h, where both plans agree")],
           "candidates": [f"{f:g}" for f in FACTORS], "splits": rows}
    (TRIALS / "validation.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    for r in rows:
        h = r["holdoutB"]
        print(f"{r['split']:22s} fitA {r['fitOnA']['lt5PctCarByFactor']} -> x{r['chosenInternalFactor']:g}; "
              f"B trial car {h['trial']['uncalibrated']['car']['lt5Pct']} -> {h['trial']['chosen']['car']['lt5Pct']}"
              f", raw {h['trial']['uncalibrated']['raw']['lt5Pct']} -> {h['trial']['chosen']['raw']['lt5Pct']}; "
              f"B DUA car {h['dua']['uncalibrated']['car']['lt5Pct']} -> {h['dua']['x2']['car']['lt5Pct']}, raw "
              f"{h['dua']['uncalibrated']['raw']['lt5Pct']} -> {h['dua']['x2']['raw']['lt5Pct']}", file=sys.stderr)


if __name__ == "__main__":
    main()
