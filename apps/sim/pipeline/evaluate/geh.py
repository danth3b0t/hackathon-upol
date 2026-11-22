"""Hourly GEH of a base run against development counters.

GEH = sqrt(2 (M - C)^2 / (M + C)), 0 when M = C = 0. M = modelled cars on the counter's edges (base flow, entered +
departed per hour), C = median over complete ordinary weekdays of the reference window.

Counters (research 05 §1D):
- EnCLOD two-edge cross-sections (direction unknown: VJEZD + |VYJEZD| vs both edges), 12-30 Jan 2026, complete
  hours, >= MIN_DAYS days (compare_counts).
- Invipo approaches (directional, one edge), ordinary weekdays 7-25 Sep 2026. Detectors at several positions along
  one lane count the same vehicles, so per lane the hourly max over its live positions is taken; lanes are summed. A
  detector-day is live with >= LIVE_RECORDS of the 84 ten-minute records 06-20; a missing record on a live day is 0.
  A day counts when every lane has a live detector.
Exclusions are decided from ids only, before any count is read: held-out sensors, sensors of sealed / prospective /
heldout events, sensors of any other non-excluded event active in the reference window, edges outside the main
component. The car adjustment multiplies counts by the median O/SV of the matched ŘSD 2025 sections (counters count
all vehicles, the demand has cars only).
"""
import math
import re
from collections import defaultdict
from datetime import date, timedelta
from statistics import median

from demand.profile import FIXED_HOLIDAYS, easter, ordinary_weekday

GUIDELINE_LT5 = 85.0
MIN_DAYS = 10
LIVE_RECORDS = 60  # of 84 ten-minute records 06-20
DAY = range(6, 20)
ENCLOD = (date(2026, 1, 12), date(2026, 1, 30))
INVIPO = (date(2026, 9, 7), date(2026, 9, 25))
# Weekend windows are widened to get enough Saturdays / Sundays (research 05 §1D). The Invipo window holds only 5
# Saturdays (6 Sundays incl. 28 Sep), so the research's >= 6 days cannot hold; >= 4 complete days per hour instead.
REFERENCE = {
    "wd": {"enclod": ENCLOD, "invipo": INVIPO, "minDays": MIN_DAYS},
    "sat": {"enclod": (date(2026, 1, 10), date(2026, 2, 28)), "invipo": (date(2026, 9, 5), date(2026, 10, 4)),
            "minDays": 4},
    "sun": {"enclod": (date(2026, 1, 10), date(2026, 2, 28)), "invipo": (date(2026, 9, 5), date(2026, 10, 4)),
            "minDays": 4},
}
STRICT_ROLES = {"sealed", "prospective", "heldout"}
HOURS = {"06-20": DAY, "0-24": range(24), "07": range(7, 8), "16": range(16, 17)}
LANE = re.compile(r"^D([VS])([A-Z]+)\s*(\d*)$", re.IGNORECASE)


def geh(m, c):
    return 0.0 if m + c == 0 else math.sqrt(2 * (m - c) ** 2 / (m + c))


def public_holiday(d):
    e = easter(d.year)
    return (d.month, d.day) in FIXED_HOLIDAYS or d in (e - timedelta(days=2), e + timedelta(days=1))


def day_type(d):
    """'wd' ordinary weekday, 'sat' Saturday (not a holiday), 'sun' Sunday or public holiday; None for 24 Dec-1 Jan
    weekdays, which are in no day type."""
    if d.weekday() == 6 or public_holiday(d):
        return "sun"
    if d.weekday() == 5:
        return "sat"
    return "wd" if ordinary_weekday(d) else None


def days(window, dt="wd"):
    first, last = window
    return [first + timedelta(i) for i in range((last - first).days + 1) if day_type(first + timedelta(i)) == dt]


def lane_key(name, det):
    """Detector layout name D<V|S><group><position><lane> -> one key per lane; positions along a lane collapse.
    'DVE21', 'DVE31' share lane 1; 'DVB 1' and 'DVB 2' are two lanes; an unparsed name is its own lane."""
    m = LANE.match((name or "").strip())
    if not m:
        return ("det", det)
    digits = m[3]
    return (m[1].upper(), m[2].upper(), digits[-1] if len(digits) >= 2 else (digits or "1"))


def approach_days(lanes, records, counts, days_):
    """lanes {key: [detector]}, records {(det, day): daytime records}, counts {(det, day): [24]} ->
    [[24 hourly counts]] for every day on which each lane has a live detector."""
    out = []
    for d in days_:
        per_lane = []
        for dets in lanes.values():
            live = [x for x in dets if records.get((x, d), 0) >= LIVE_RECORDS]
            if not live:
                break
            per_lane.append([max(counts.get((x, d), [0] * 24)[h] for x in live) for h in range(24)])
        else:
            out.append([sum(v[h] for v in per_lane) for h in range(24)])
    return out


def excluded_ids(events, window):
    """{sensor id: reason} for ids that must not be read in this reference window."""
    first, last = window
    out = {i: "zadržený senzor pro nezávislé ověření (heldOutSensors)" for i in events["heldOutSensors"]}
    for ev in events["events"]:
        if ev["role"] in STRICT_ROLES:
            reason = f"senzor události {ev['id']} ({ev['role']}), data se nečtou"
        elif ev["role"] != "excluded" and date.fromisoformat(ev["from"]) <= last \
                and date.fromisoformat(ev["to"]) >= first:
            reason = f"v referenčním období probíhá událost {ev['id']}"
        else:
            continue
        for s in ev["sensors"]:
            out.setdefault(s, reason)
    return out


def counter(s, kind, status, reason=None):
    return {"id": s["id"], "source": s["source"], "kind": kind, "name": s["name"], "lon": s["lon"], "lat": s["lat"],
            "edges": s["edges"], "status": status, "reason": reason, "band": None, "daytimeMedianGeh": None,
            "daytimeMedianGehCar": None, "hours": []}


def select(sensors, events, main_edges, ref=REFERENCE["wd"]):
    """(counters with status and reason, {counter id: ids to read}); no count is read here."""
    ex_e, ex_i = excluded_ids(events, ref["enclod"]), excluded_ids(events, ref["invipo"])
    out, read = [], {}
    for s in sorted(sensors, key=lambda s: s["id"]):
        if s["status"] != "matched" or s["source"] not in ("enclod", "invipo"):
            continue
        if s["source"] == "enclod":
            c = counter(s, "cross-section", "excluded")
            ids, ex = [s["id"]], ex_e
            if len(s["edges"]) != 2:
                c["reason"] = "profil počítá jen jeden směr a směr sčítače není znám"
        else:
            c = counter(s, "approach", "excluded")
            ids, ex = s["members"], ex_i
        hit = [ex[i] for i in [s["id"], *ids] if i in ex]
        off = [e for e in s["edges"] if e not in main_edges]
        if c["reason"]:
            pass
        elif hit:
            c["reason"] = hit[0]
        elif off:
            c["reason"] = f"hrana {', '.join(off)} leží mimo hlavní souvislou síť, model na ní nemá provoz"
        else:
            c["status"] = "scored"
            read[s["id"]] = ids
        out.append(c)
    return out, read


def stats(rows, adjust):
    """rows: (counter id, hour, model, observed)."""
    g = [geh(m, c * adjust) for _, _, m, c in rows]
    if not g:
        return None
    def part(sel):
        x = [v for v, r in zip(g, rows) if sel(r[3] * adjust)]
        return {"n": len(x), "lt5Pct": round(100 * sum(v < 5 for v in x) / len(x), 1) if x else None}
    lt5 = round(100 * sum(v < 5 for v in g) / len(g), 1)
    sc = sum(r[3] * adjust for r in rows)
    return {"n": len(g), "counters": len({r[0] for r in rows}), "lt5Pct": lt5,
            "lt10Pct": round(100 * sum(v < 10 for v in g) / len(g), 1), "medianGeh": round(median(g), 2),
            "highFlow": part(lambda c: c >= 100), "lowFlow": part(lambda c: c < 100),
            "volumeRatio": round(sum(r[2] for r in rows) / sc, 3) if sc else None, "pass": lt5 >= GUIDELINE_LT5}


def band(x):
    return "lt5" if x < 5 else "5to10" if x < 10 else "ge10"


def score(counters, model, observed, car, min_days=MIN_DAYS):
    """Fill counter hours from model {id: [24]} and observed {id: {h: (days, med, lo, hi)}}; return summary rows."""
    rows = defaultdict(list)
    for c in counters:
        if c["status"] != "scored":
            continue
        obs = observed.get(c["id"], {})
        for h in range(24):
            n, med, lo, hi = obs.get(h, (0, None, None, None))
            ok = n >= min_days
            m = model[c["id"]][h]
            c["hours"].append({"h": h, "model": m, "observed": {"median": med, "min": lo, "max": hi, "days": n}
                               if ok else None, "geh": round(geh(m, med), 2) if ok else None,
                               "gehCar": round(geh(m, med * car), 2) if ok else None})
            if ok:
                rows[c["source"]].append((c["id"], h, m, med))
        day = [x for x in c["hours"] if x["h"] in DAY and x["geh"] is not None]
        if not day:
            c.update(status="excluded", reason=f"žádná hodina 06–20 s alespoň {min_days} úplnými dny měření")
            continue
        c["daytimeMedianGeh"] = round(median(x["geh"] for x in day), 2)
        c["daytimeMedianGehCar"] = round(median(x["gehCar"] for x in day), 2)
        c["band"] = band(c["daytimeMedianGehCar"])
    scored = {c["id"] for c in counters if c["status"] == "scored"}
    summary = []
    for scope in ("all", "enclod", "invipo"):
        rs = [r for src, x in rows.items() if scope in ("all", src) for r in x if r[0] in scored]
        for label, hours in HOURS.items():
            sub = [r for r in rs if r[1] in hours]
            for adjust, f in (("car", car), ("raw", 1.0)):
                s = stats(sub, f)
                if s:
                    summary.append({"scope": scope, "hours": label, "adjust": adjust, **s})
    return summary


def rsd_daily(sensors, census, gateways, model):
    """Daily cars: model both edges vs ŘSD O × 1.1 (TP 189 weekday factor); gateways feed the demand (in-sample)."""
    out = {"gateway": [], "interior": []}
    for s in sensors:
        if s["source"] != "rsd" or s["status"] != "matched":
            continue
        sid = s["id"].split(":", 1)[1]
        o = census.get(sid, (None, None))[0]
        if o:
            out["gateway" if sid in gateways else "interior"].append(sum(sum(model[e]) for e in s["edges"]) / (o * 1.1))
    return {k: {"n": len(v), "medianRatio": round(median(v), 3) if v else None,
                "within15Pct": round(100 * sum(abs(x - 1) <= 0.15 for x in v) / len(v), 1) if v else None}
            for k, v in out.items()}
