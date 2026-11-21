"""Development-only hourly flow diagnostic. No fitting, held-out scores, or inferred speeds."""
from datetime import date, timedelta
import json
from pathlib import Path

import duckdb

from registry.lock import digest

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public/data"
FIRST, LAST = date(2026, 1, 12), date(2026, 1, 30)
MIN_DAYS = 10


def enclod_hours(parquet, ids, days):
    """{(profile id, local hour): (complete days, median, min, max)} of VJEZD + |VYJEZD| over the given local dates."""
    with duckdb.connect() as con:
        con.execute("SET TimeZone='Europe/Prague'")
        rows = con.execute("""
            WITH complete AS (
                SELECT PROFIL_ID, CAST(CAS AS DATE) AS local_day, hour(CAS) AS h,
                       sum(VJEZD + abs(VYJEZD)) AS n
                FROM read_parquet(?)
                WHERE PROFIL_ID IN (SELECT unnest(?::VARCHAR[]))
                  AND CAST(CAS AS DATE) IN (SELECT unnest(?::DATE[]))
                GROUP BY ALL
                HAVING count(*) = 4 AND count(VJEZD + abs(VYJEZD)) = 4
                   AND count(DISTINCT minute(CAS)) FILTER (
                       WHERE minute(CAS) % 15 = 0 AND date_trunc('minute', CAS) = CAS
                   ) = 4
            )
            SELECT PROFIL_ID, h, count(*), median(n), min(n), max(n)
            FROM complete GROUP BY ALL
        """, [str(parquet), list(ids), list(days)]).fetchall()
    return {(pid, h): (n, med, lo, hi) for pid, h, n, med, lo, hi in rows}


def build(base, sensors, events, lock, parquet):
    signature = digest({"events": events["events"], "heldOutSensors": events["heldOutSensors"], "rules": lock["rules"]})
    if signature != lock["sha256"] or signature != events["lock"]["sha256"]:
        raise ValueError("Frozen holdout does not match the event registry")
    if base["meta"]["hours"] != list(range(24)):
        raise ValueError("Expected the full weekday base, not a scenario window")
    # Only two-edge EnCLOD profiles have the both-directions cross-section used in this scorecard.
    held = set(events["heldOutSensors"])
    sites = [s for s in sensors if s["source"] == "enclod" and s["status"] == "matched"
             and s["id"] not in held and len(set(s["edges"])) == len(s["edges"]) == 2]
    ids = [s["id"].removeprefix("enclod:") for s in sites]
    weekdays = [FIRST + timedelta(days=i) for i in range((LAST - FIRST).days + 1)
                if (FIRST + timedelta(days=i)).weekday() < 5]
    obs = enclod_hours(parquet, ids, weekdays)
    edge = {eid: row for eid, row in zip(base["edges"], base["flow"], strict=True)}
    out = []
    for s in sorted(sites, key=lambda s: s["name"]):
        pair = [edge[e] for e in s["edges"]]  # fail on stale matches, never count a missing edge as zero
        hours = []
        for h in range(24):
            days, med, lo, hi = obs.get((s["id"].removeprefix("enclod:"), h), (0, None, None, None))
            hours.append({"model": sum(f[h] for f in pair), "days": days,
                          "observed": {"median": med, "min": lo, "max": hi} if days >= MIN_DAYS else None})
        out.append({**{k: s[k] for k in ("id", "name", "lon", "lat", "edges")}, "hours": hours})
    return {"from": FIRST.isoformat(), "to": LAST.isoformat(), "weekdays": len(weekdays), "minDays": MIN_DAYS,
            "runId": base["meta"]["runId"], "netSha256": base["meta"]["netSha256"], "holdoutSha256": signature,
            "sites": out}


def main():
    def load(path):
        return json.loads(path.read_text())
    base = load(PUBLIC / "traffic/base.json")
    if base["meta"]["netSha256"] != load(PUBLIC / "network-audit.json")["netSha256"]:
        raise ValueError("Published base and network audit disagree; rebuild the comparison inputs")
    result = build(base, load(PUBLIC / "sensors.json")["sensors"], load(PUBLIC / "events.json"),
                   load(ROOT / "pipeline/inputs/holdout.lock.json"), ROOT / "data/work/archive/enclod_counts.parquet")
    (PUBLIC / "count-comparison.json").write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f'{len(result["sites"])} development profiles × 24 hours; base {result["runId"]}')


if __name__ == "__main__":
    main()
