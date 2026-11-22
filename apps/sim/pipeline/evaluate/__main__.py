"""python -m evaluate geh [--traffic <base.json>] [--day-type wd]

Writes apps/sim/public/data/geh.json and the copy the web app serves, apps/web/public/data/geh.json. Refuses to run when the
base and the network audit disagree on the net, or the holdout digest does not match its lock.
"""
import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path
from statistics import median

import duckdb

from compare_counts import enclod_hours
from registry.lock import digest

from . import ARCHIVE, PIPELINE, PUBLIC, ROOT, WEB_PUBLIC
from . import geh as G

COMMAND = "uv run --directory apps/sim/pipeline python -m evaluate geh"


def invipo_reader(con):
    layout = {(i, int(n)): nm for i, n, nm in con.execute(
        f"SELECT item_id, no, name FROM read_parquet('{ARCHIVE}/invipo_layout.parquet') WHERE type='Detector'"
    ).fetchall()}

    def read(detectors, days_):
        """detectors ['invipo:item:det'] -> (records {(id, day): n 06-20}, counts {(id, day): [24]})."""
        con.execute("CREATE OR REPLACE TEMP TABLE want(id VARCHAR)")
        con.executemany("INSERT INTO want VALUES (?)", [(d,) for d in sorted(detectors)])
        q = con.execute(f"""
            SELECT 'invipo:'||item_id||':'||detector_id AS id, CAST(interval_start AS DATE) AS day,
                   hour(interval_start) AS h, sum(coalesce(vehicles, vehicles_per_hour / 6)) AS n, count(*) AS k
            FROM read_parquet('{ARCHIVE}/invipo_detector_data.parquet')
            JOIN want ON want.id = 'invipo:'||item_id||':'||detector_id
            WHERE CAST(interval_start AS DATE) IN (SELECT unnest(?::DATE[]))
            GROUP BY ALL""", [days_]).fetchall()
        records, counts = defaultdict(int), defaultdict(lambda: [0] * 24)
        for i, d, h, n, k in q:
            counts[i, d][h] = n or 0
            if h in G.DAY:
                records[i, d] += k
        return records, counts
    return layout, read


def build(base, sensors, events, lock, main_edges, census, gateways, enclod_read, invipo_layout, invipo_read):
    signature = digest({"events": events["events"], "heldOutSensors": events["heldOutSensors"], "rules": lock["rules"]})
    if signature != lock["sha256"] or signature != events["lock"]["sha256"]:
        raise ValueError("Frozen holdout does not match the event registry")
    if base["meta"]["hours"] != list(range(24)):
        raise ValueError("Expected a full-day base, not a scenario window")
    flow = dict(zip(base["edges"], base["flow"], strict=True))
    dt = base["meta"].get("dayType", "wd")
    ref = G.REFERENCE[dt]
    counters, read = G.select(sensors, events, main_edges, ref)
    by_id = {s["id"]: s for s in sensors}
    model = {cid: [sum(flow[e][h] for e in by_id[cid]["edges"]) for h in range(24)] for cid in read}
    observed = {}
    enc = [cid for cid in read if cid.startswith("enclod:")]
    if enc:
        obs = enclod_read([c.removeprefix("enclod:") for c in enc], G.days(ref["enclod"], dt))
        for cid in enc:
            observed[cid] = {h: v for (p, h), v in obs.items() if p == cid.removeprefix("enclod:")}
    inv = [cid for cid in read if cid.startswith("invipo:")]
    collapsed = 0
    if inv:
        days_ = G.days(ref["invipo"], dt)
        records, counts = invipo_read([d for cid in inv for d in read[cid]], days_)
        for cid in inv:
            lanes = defaultdict(list)
            for d in read[cid]:
                _, item, det = d.split(":")
                lanes[G.lane_key(invipo_layout.get((item, int(det))), det)].append(d)
            collapsed += len(read[cid]) - len(lanes)
            per_day = G.approach_days(lanes, records, counts, days_)
            observed[cid] = {h: (len(per_day), median(x[h] for x in per_day), min(x[h] for x in per_day),
                                 max(x[h] for x in per_day)) for h in range(24)} if per_day else {}
    shares = [o / sv for o, sv in census.values() if o and sv]
    matched = [s["id"].split(":", 1)[1] for s in sensors if s["source"] == "rsd" and s["status"] == "matched"]
    car_shares = [census[i][0] / census[i][1] for i in matched if i in census and census[i][1]]
    car = round(median(car_shares or shares), 3)
    summary = G.score(counters, model, observed, car, ref["minDays"])
    scored = sum(c["status"] == "scored" for c in counters)
    return {
        "meta": {"runId": base["meta"]["runId"], "netSha256": base["meta"]["netSha256"], "holdoutSha256": signature,
                 "dayType": dt, "role": "development", "calibrated":
                 base["meta"].get("calibrated", False), "headline": {"scope": "all", "hours": "06-20", "adjust": "car"},
                 "carShare": {"value": car, "source": f"medián podílu O/SV na {len(car_shares)} úsecích ŘSD 2025",
                              "assumption": "sčítače počítají všechna vozidla, model jen osobní auta; pozorování se "
                                            "násobí podílem osobních aut"},
                 "band": "medián GEH 06–20 h, pozorování × podíl osobních aut",
                 "reference": {"enclod": {"from": str(ref["enclod"][0]), "to": str(ref["enclod"][1]),
                                          "minDays": ref["minDays"]},
                               "invipo": {"from": str(ref["invipo"][0]), "to": str(ref["invipo"][1]),
                                          "minDays": ref["minDays"],
                                          "liveRecords": f"{G.LIVE_RECORDS}/84", "positionsCollapsed": collapsed}},
                 "demandAdjustment": base["meta"].get("demandAdjustment"),
                 # the engine re-simulates a DUA base (e.g. signals off at night) without changing its runId
                 "nightSignalsOff": base["meta"].get("nightSignalsOff"), "engine": base["meta"].get("engine"),
                 "fit": ("in-sample: the demand factors were chosen on these development counters"
                         if base["meta"].get("demandAdjustment") else "none: demand prior, not fitted to counts"),
                 "guideline": {"lt5Pct": G.GUIDELINE_LT5}, "countersScored": scored,
                 "countersExcluded": len(counters) - scored, "command": COMMAND},
        "summary": summary,
        # ŘSD census values are weekday-scaled annual averages (O × 1.1): no weekend reference
        "rsdDaily": G.rsd_daily(sensors, census, gateways, flow) if dt == "wd" else None,
        "screenlines": {"status": "insufficient", "reason": "méně než 5 směrových sčítačů na linii"},
        "counters": counters,
    }


def load(path):
    return json.loads(Path(path).read_text())


def evaluate(base):
    """geh.json for a full-day base (traffic/base.json shape) on the published network."""
    if base["meta"]["netSha256"] != load(PUBLIC / "network-audit.json")["netSha256"]:
        raise SystemExit("Base and network audit disagree on the net; rebuild before scoring")
    main_edges = {f["properties"]["id"] for f in load(PUBLIC / "network.geojson")["features"]
                  if f["properties"]["in_main_component"]}
    con = duckdb.connect()
    con.execute("SET TimeZone='Europe/Prague'")
    census = {c.strip(): (o, sv) for c, o, sv in con.execute(
        f"SELECT CIS_SU, O, SV FROM read_parquet('{ARCHIVE}/rsd_census2025.parquet')").fetchall()}
    demand = load(ROOT / "data" / "work" / "demand" / "summary.json")
    gateways = {g["rsd"]["section"] for g in demand["gateways"] if g.get("rsd")}
    layout, invipo_read = invipo_reader(con)
    return build(base, load(PUBLIC / "sensors.json")["sensors"], load(PUBLIC / "events.json"),
                 load(PIPELINE / "inputs" / "holdout.lock.json"), main_edges, census, gateways,
                 lambda ids, days_: enclod_hours(ARCHIVE / "enclod_counts.parquet", ids, days_),
                 layout, invipo_read)


def headline(result, adjust):
    return next(s for s in result["summary"] if (s["scope"], s["hours"], s["adjust"]) == ("all", "06-20", adjust))


def score_flow(flow):
    """Headline and ŘSD daily check for an edge -> [24] flow dict on the published weekday network (trials)."""
    meta = {**load(PUBLIC / "traffic" / "base.json")["meta"], "runId": "trial"}
    result = evaluate({"meta": meta, "edges": list(flow), "flow": list(flow.values())})
    return {"headline": {"car": headline(result, "car"), "raw": headline(result, "raw")},
            "rsdDaily": result["rsdDaily"],
            "perSource": [s for s in result["summary"] if s["hours"] == "06-20" and s["scope"] != "all"]}


def main(argv=None):
    p = argparse.ArgumentParser(prog="python -m evaluate")
    p.add_argument("command", choices=["geh"])
    p.add_argument("--traffic", default=str(PUBLIC / "traffic" / "base.json"))
    p.add_argument("--compare", help="an earlier base.json whose headline is kept beside this one")
    p.add_argument("--validation", help="validation.json from python -m evaluate.validate -> meta.validation")
    p.add_argument("--out", nargs="+", default=[str(PUBLIC / "geh.json"), str(WEB_PUBLIC / "geh.json")])
    a = p.parse_args(argv)
    result = evaluate(load(a.traffic))
    if a.compare:
        before = evaluate(load(a.compare))
        result["meta"]["comparison"] = {"runId": before["meta"]["runId"], "fit": before["meta"]["fit"],
                                        "nightSignalsOff": before["meta"]["nightSignalsOff"],
                                        "headline": {k: headline(before, k) for k in ("car", "raw")}}
    if a.validation:
        result["meta"]["validation"] = load(a.validation)
    text = json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n"
    for o in map(Path, a.out):
        o.parent.mkdir(parents=True, exist_ok=True)
        o.write_text(text)
    h, r = headline(result, "car"), headline(result, "raw")
    print(f"base {result['meta']['runId']}: {h['counters']} counters, {h['n']} counter-hours 06-20; GEH<5 "
          f"{h['lt5Pct']} % car-adjusted (x{result['meta']['carShare']['value']}), {r['lt5Pct']} % raw; "
          f"median {h['medianGeh']}; volume ratio {r['volumeRatio']} -> {', '.join(a.out)}", file=sys.stderr)


if __name__ == "__main__":
    main()
