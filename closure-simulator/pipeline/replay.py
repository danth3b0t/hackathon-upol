"""Milestone 1 replay: EnCLOD quarter-hours on 17. listopadu before and during the Velkomoravská works.

raw provider rows (JSON array of ArcGIS attribute objects)
  -> data/work/enclod_quarters.parquet   (two sites, typed, UTC instants)
  -> DuckDB slot grid per site and Europe/Prague day (missing / zero / null / duplicate kept apart)
  -> public/data/replay.json             (everything the screen displays; the browser computes nothing)

Usage: uv run --project pipeline python pipeline/replay.py --raw PATH [--out PATH] [--work DIR]
"""
import argparse
import hashlib
import json
import sys
from datetime import date
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
TZ = "Europe/Prague"

# Provider profile layer, queried 21 Nov 2026 (ID, NAZEV, LAT, LON).
SITES = [
    {"id": "eQsZv5msUDjLgqEAHMSAp4", "name": "17.listopadu JIH", "short": "JIH", "lon": 17.260640, "lat": 49.589588},
    {"id": "d2Hj5pr3FdEdriazkwzU3k", "name": "17.listopadu Sever", "short": "Sever", "lon": 17.265114, "lat": 49.595013},
]
# The shared extract was requested as TIMESTAMP >= '2025-10-01' AND < '2025-12-01' (UTC strings). Local days that
# the request only partly covers (1 Oct, 1 Dec) are enumerated so the cut-off stays visible.
EXTRACT_UTC = ("2025-10-01T00:00:00+00:00", "2025-12-01T00:00:00+00:00")
FIRST_DATE, LAST_DATE = date(2025, 10, 1), date(2025, 12, 1)
WORKS_START = date(2025, 11, 3)  # ŘSD notice of 29 Oct 2025: 1+1 regime from Monday 3 Nov 2025
HOLIDAYS = {date(2025, 10, 28): "Den vzniku samostatného československého státu",
            date(2025, 11, 17): "Den boje za svobodu a demokracii"}
MIN_DAY_SHARE = 0.6
WINDOWS = [
    {"id": "am", "label": "07–08", "start": 7, "end": 8},
    {"id": "mid", "label": "09–12", "start": 9, "end": 12},
    {"id": "day", "label": "celý den", "start": 0, "end": 24},
]
RULES = ("legacy", "complete")
VALID = ("o", "z")  # exactly one row with a value (an explicit zero is a valid observation)

SNAPSHOT_FILE_SHA256 = "71c826e14723478bee2f1f404a4a7a59abe72263b0b76f88b67c1c2253923727"  # shared 79,824-row cache
# SHA-256 of the sorted "PROFIL_ID|TIMESTAMP|INTENZITA" lines of the two sites; identical for the shared cache and
# for a narrow re-fetch (fetch_enclod.py), checked against the live service on 21 Nov 2026.
PINNED_ROWS_SHA256 = "4de0799e8209f914f66b7135c087af3015c828b551e11a90bf47e540e1e804f7"

# ŘSD notice "Do prosince vyměníme porušený mostní závěr…" (29 Oct 2025, read 21 Nov 2026) and the ŘSD bridge register
# (geoportal.rsd.cz WMS_objekty/MapServer/2). Bridge 35-147..1 starts at km 245.850 and is 678 m long; the parallel
# object 35-147..2 starts at km 246.528, i.e. where 35-147..1 ends. Neither the joint's position on the bridge nor the
# limits of the 1+1 regime are published.
WORKS = {
    "title": "Výměna mostního závěru na mostě 35-147..1, silnice I/35 (Velkomoravská) u Baumaxu",
    "start": WORKS_START.isoformat(),
    "plannedEnd": "7. 12. 2025 (NDIC 68fb6eba9a796aee3f352169); 16.–19. 12. 2025 samostatná etapa",
    "regime": "1+1 – jeden jízdní pruh v každém směru po volné části vozovky",
    "closedExit": "Ve směru od centra uzavřen sjezd z I/35 k vlakovému nádraží a na Jeremenkovu (rampy u areálu Zory).",
    "detour": "Holická – Wittgensteinova – třída Kosmonautů",
    "notice": {"url": "https://kraje.rsd.cz/olomoucky/do-prosince-vymenime-poruseny-mostni-zaver-na-silnici-vedouci-pres-olomouc/",
               "published": "2025-10-29", "publisher": "ŘSD, Olomoucký kraj"},
    "bridge": {"id": "35-147..1", "lengthM": 678, "start": [17.270142, 49.583913], "end": [17.277836, 49.587443],
               "register": "https://geoportal.rsd.cz/arcgis/rest/services/WMS_objekty/MapServer/2"},
    "approximate": ("Polohu mostního závěru na 678 m dlouhém mostě ani hranice režimu 1+1 ŘSD nezveřejnilo. Úsek je "
                    "zakreslen přibližně jako spojnice počátků mostních objektů 35-147..1 a 35-147..2."),
    # Other works in the comparison window, from the NDIC event records served by Invipo (read 21 Nov 2026).
    "events": "https://data-ol.invipo.partners/dataset/dopravni-udalosti",
    "confounders": [
        {"what": "Pasteurova, objížďka po 17. listopadu", "from": "2025-10-01", "to": "2025-10-28", "onSite": True,
         "ndic": ["68dd0fd499c5b2f7c3aeeb4e", "68dd0fd499c5b2f7c3aeeb4f"]},
        {"what": "Polská, úplná uzavírka", "from": "2025-09-15", "to": "2025-10-21", "onSite": False,
         "ndic": ["68c40457cc709a60c5d36f4a", "68b1611bcc709a60c5987877"]},
        {"what": "Jeremenkova, jeden pruh", "from": "2025-09-10", "to": "2025-11-11", "onSite": False,
         "ndic": ["68a442a0cc709a60c5954365"]},
        {"what": "Hamerská, odbočovací pruh", "from": "2025-10-14", "to": "2025-11-14", "onSite": False,
         "ndic": ["68e4b41399c5b2f7c3531057"]},
        {"what": "Na Bystřičce, úplná uzavírka", "from": "2025-10-20", "to": "2025-11-20", "onSite": False,
         "ndic": ["68e66c3f99c5b2f7c390f51b"]},
        {"what": "Rooseveltova, jeden pruh", "from": "2025-10-27", "to": "2025-11-21", "onSite": False,
         "ndic": ["68f200890552ff1dfb8064e2"]},
    ],
}

COUNTS_URL = ("https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/"
              "po%C4%8Dty_pr%C5%AFjezd%C5%AF_automobil%C5%AF_dopravn%C3%ADmi_profily_v_Olomouci/FeatureServer/0")
PROFILES_URL = ("https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/"
                "dopravn%C3%AD_profily_v_Olomouci/FeatureServer/0")


def sql_str(s):
    return "'" + str(s).replace("'", "''") + "'"


def upper_middle(values):
    """Median convention of the legacy filter: the upper middle sorted value for an even count."""
    s = sorted(values)
    return s[len(s) // 2]


def load(con, raw_path, work_dir, site_ids):
    """Raw JSON -> typed two-site Parquet -> table obs. Returns the canonical row hash and row counts."""
    con.execute(f"""
        CREATE TABLE raw AS SELECT PROFIL_ID AS site, "TIMESTAMP" AS label, INTENZITA AS value
        FROM read_json({sql_str(raw_path)}, format='array',
                       columns={{PROFIL_ID: 'VARCHAR', "TIMESTAMP": 'VARCHAR', INTENZITA: 'INTEGER'}})""")
    rows_in_file, zero_rows, null_rows = con.execute(
        "SELECT count(*), count(*) FILTER (WHERE value = 0), count(*) FILTER (WHERE value IS NULL) FROM raw").fetchone()
    con.execute(f"DELETE FROM raw WHERE site NOT IN ({', '.join(map(sql_str, site_ids))})")
    # A label without an explicit offset would silently be read in the session time zone.
    bad = con.execute(r"""SELECT label FROM raw WHERE label IS NULL
                          OR NOT regexp_matches(label, '(Z|[+-]\d\d:\d\d)$') LIMIT 3""").fetchall()
    if bad:
        raise ValueError(f"timestamps without an explicit UTC offset: {bad}")
    con.execute("CREATE TABLE typed AS SELECT site, label, CAST(label AS TIMESTAMPTZ) AS ts, value FROM raw")
    off_grid = con.execute("SELECT label FROM typed WHERE epoch(ts)::BIGINT % 900 <> 0 LIMIT 3").fetchall()
    if off_grid:
        raise ValueError(f"timestamps off the quarter-hour grid: {off_grid}")
    lines = con.execute("""SELECT site || '|' || label || '|' || coalesce(value::VARCHAR, 'null') AS l
                           FROM typed ORDER BY l""").fetchall()
    rows_hash = hashlib.sha256("".join(l + "\n" for (l,) in lines).encode()).hexdigest()
    work_dir.mkdir(parents=True, exist_ok=True)
    parquet = work_dir / "enclod_quarters.parquet"
    con.execute(f"COPY (SELECT site, label, ts, value FROM typed ORDER BY site, ts, value) TO {sql_str(parquet)} "
                "(FORMAT parquet)")
    con.execute(f"CREATE TABLE obs AS SELECT * FROM read_parquet({sql_str(parquet)})")
    span = {site: [lo, hi] for site, lo, hi in con.execute(
        "SELECT site, min(ts)::VARCHAR, max(ts)::VARCHAR FROM obs GROUP BY site ORDER BY site").fetchall()}
    return rows_hash, {"rowsInFile": rows_in_file, "zeroRowsInFile": zero_rows, "nullRowsInFile": null_rows,
                       "rowsUsed": len(lines), "recordSpanUtc": span}


def build_slots(con, site_ids):
    """One row per site x expected quarter-hour of every enumerated Europe/Prague day (92/96/100 per day)."""
    sites = ", ".join(f"({sql_str(s)})" for s in site_ids)
    windows = ", ".join(f"({sql_str(w['id'])}, {w['start']}, {w['end']})" for w in WINDOWS)
    con.execute(f"CREATE TABLE windows(id VARCHAR, h0 INTEGER, h1 INTEGER); INSERT INTO windows VALUES {windows}")
    con.execute(f"""
        CREATE TABLE slots AS
        WITH days AS (
            SELECT s.site, d::DATE AS date
            FROM (VALUES {sites}) s(site),
                 generate_series(DATE '{FIRST_DATE}', DATE '{LAST_DATE}', INTERVAL 1 DAY) t(d)
        ), grid AS (
            SELECT site, date, unnest(generate_series(
                date::TIMESTAMP AT TIME ZONE '{TZ}',
                (date + 1)::TIMESTAMP AT TIME ZONE '{TZ}' - INTERVAL 15 MINUTE,
                INTERVAL 15 MINUTE)) AS ts
            FROM days
        ), indexed AS (
            SELECT *, row_number() OVER (PARTITION BY site, date ORDER BY ts) - 1 AS idx FROM grid
        ), joined AS (
            SELECT g.site, g.date, g.idx, g.ts,
                   strftime(timezone('{TZ}', g.ts), '%H:%M') AS local_label,
                   hour(timezone('{TZ}', g.ts)) AS local_hour,
                   g.ts < TIMESTAMPTZ '{EXTRACT_UTC[0]}' OR g.ts >= TIMESTAMPTZ '{EXTRACT_UTC[1]}' AS outside,
                   count(o.ts) AS n_rows, count(o.value) AS n_values, count(DISTINCT o.value) AS n_distinct,
                   sum(o.value) AS value_sum,
                   list(o.value ORDER BY o.value) FILTER (WHERE o.ts IS NOT NULL) AS row_values
            FROM indexed g LEFT JOIN obs o ON o.site = g.site AND o.ts = g.ts
            GROUP BY ALL
        )
        SELECT *, CASE
            WHEN n_rows > 1 THEN CASE WHEN n_distinct > 1 OR n_values < n_rows THEN 'c' ELSE 'd' END
            WHEN n_rows = 1 AND n_values = 0 THEN 'n'
            WHEN n_rows = 1 AND value_sum = 0 THEN 'z'
            WHEN n_rows = 1 THEN 'o'
            WHEN outside THEN 'x'
            ELSE 'm' END AS state
        FROM joined""")
    unmatched = con.execute("""SELECT count(*) FROM obs o WHERE NOT EXISTS
                               (SELECT 1 FROM slots s WHERE s.site = o.site AND s.ts = o.ts)""").fetchone()[0]
    if unmatched:
        raise ValueError(f"{unmatched} rows fall outside the enumerated local dates {FIRST_DATE}..{LAST_DATE}")


def window_stats(con):
    """Per site/day/window: expected quarters, coverage counts, legacy sum and completeness."""
    rows = con.execute(f"""
        SELECT s.site, s.date, w.id,
               count(*) AS expected,
               count(*) FILTER (WHERE n_rows > 0) AS present,
               count(*) FILTER (WHERE state = 'm') AS missing,
               count(*) FILTER (WHERE state = 'x') AS outside,
               count(*) FILTER (WHERE state = 'z') AS zero,
               count(*) FILTER (WHERE state = 'n') AS null_,
               count(*) FILTER (WHERE state IN ('d', 'c')) AS dup,
               coalesce(sum(value_sum), 0) AS legacy_sum,
               bool_and(state IN {VALID}) AS complete
        FROM slots s JOIN windows w ON s.local_hour >= w.h0 AND s.local_hour < w.h1
        GROUP BY ALL""").fetchall()
    out = {}
    for site, day, wid, expected, present, missing, outside, zero, null_, dup, legacy_sum, complete in rows:
        out[(site, day, wid)] = {"expected": expected, "present": present, "missing": missing, "outside": outside,
                                 "zero": zero, "null": null_, "dup": dup, "sum": int(legacy_sum),
                                 "complete": bool(complete)}
    return out


def gaps_and_bursts(slots):
    """Runs of missing quarters per site, and likely delayed batches: either of the first two observations after a
    run that exceeds twice the largest of the four observations after them. The batch flag is for display only and
    changes no rule."""
    by_site = {}
    for s in slots:
        by_site.setdefault(s["site"], []).append(s)
    gaps, bursts = [], set()
    for seq in by_site.values():
        i = 0
        while i < len(seq):
            if seq[i]["state"] != "m":
                i += 1
                continue
            j = i
            while j < len(seq) and seq[j]["state"] == "m":
                j += 1
            nxt = seq[j] if j < len(seq) and seq[j]["state"] in VALID else None
            gaps.append({"site": seq[i]["site"], "date": seq[i]["date"], "from": seq[i]["local_label"],
                         "fromIdx": seq[i]["idx"], "count": j - i,
                         "next": None if nxt is None else {"date": nxt["date"].isoformat(),
                                                           "label": nxt["local_label"], "value": nxt["value_sum"]}})
            after = seq[j:j + 6]
            if len(after) == 6 and all(s["state"] in VALID for s in after):
                ref = max(s["value_sum"] for s in after[2:])
                bursts.update((s["site"], s["date"], s["idx"]) for s in after[:2] if s["value_sum"] > 2 * ref)
            i = j
    return gaps, bursts


def eligibility(day_rows, day_total):
    """The documented legacy rule. Returns per-site medians, retained days and per-day (legacy, reason)."""
    sites = {}
    for site in {k[0] for k in day_total}:
        days = sorted(d for s, d in day_total if s == site)

        def candidate(d, works):
            return (d.weekday() < 5 and d not in HOLIDAYS and day_rows[(site, d)] > 0
                    and (d >= WORKS_START) == works)

        pre = [d for d in days if candidate(d, False)]
        pre_median = upper_middle([day_total[(site, d)] for d in pre]) if pre else None
        pre_kept = [d for d in pre if day_total[(site, d)] >= MIN_DAY_SHARE * pre_median]
        base_median = upper_middle([day_total[(site, d)] for d in pre_kept]) if pre_kept else None
        works_kept = [d for d in days if candidate(d, True) and base_median is not None
                      and day_total[(site, d)] >= MIN_DAY_SHARE * base_median]
        status = {}
        for d in days:
            works = d >= WORKS_START
            kept = d in (works_kept if works else pre_kept)
            reason = None
            if not kept:
                reason = ("weekend" if d.weekday() >= 5 else "holiday" if d in HOLIDAYS
                          else "no_rows" if day_rows[(site, d)] == 0 else "below_share")
            status[d] = {"legacy": kept, "reason": reason, "median": base_median if works else pre_median}
        sites[site] = {"preMedian": pre_median, "baselineMedian": base_median, "status": status,
                       "pre": pre_kept, "works": works_kept}
    return sites


def summarize(elig, wstats):
    summary = {}
    for site, e in elig.items():
        summary[site] = {}
        for w in WINDOWS:
            summary[site][w["id"]] = {}
            for rule in RULES:
                groups = {}
                for g in ("pre", "works"):
                    days = [d for d in e[g] if rule == "legacy" or wstats[(site, d, w["id"])]["complete"]]
                    sums = [wstats[(site, d, w["id"])]["sum"] for d in days]
                    groups[g] = {"mean": sum(sums) / len(sums) if sums else None, "n": len(sums),
                                 "dates": [d.isoformat() for d in days]}
                pre, works = groups["pre"]["mean"], groups["works"]["mean"]
                absolute = None if pre is None or works is None else works - pre
                pct = None if absolute is None or pre == 0 else 100 * absolute / pre
                summary[site][w["id"]][rule] = {**groups, "abs": absolute, "pct": pct}
    return summary


def profiles(elig, slots):
    """Mean vehicles per local quarter-hour label. legacy: every retained day, a missing quarter counts as 0.
    complete: per label, only retained days with a valid observation in that quarter."""
    labels = [f"{m // 60:02d}:{m % 60:02d}" for m in range(0, 1440, 15)]
    pos = {l: i for i, l in enumerate(labels)}
    out = {}
    for site, e in elig.items():
        out[site] = {"legacy": {}, "complete": {}}
        for g in ("pre", "works"):
            days = set(e[g])
            legacy_sum = [0] * 96
            comp_sum, comp_n = [0] * 96, [0] * 96
            for s in slots:
                if s["site"] != site or s["date"] not in days:
                    continue
                i = pos[s["local_label"]]
                legacy_sum[i] += s["value_sum"] or 0
                if s["state"] in VALID:
                    comp_sum[i] += s["value_sum"]
                    comp_n[i] += 1
            n = len(days)
            out[site]["legacy"][g] = {"v": [round(x / n, 3) if n else None for x in legacy_sum], "n": [n] * 96}
            out[site]["complete"][g] = {"v": [round(x / k, 3) if k else None for x, k in zip(comp_sum, comp_n)],
                                        "n": comp_n}
    return labels, out


def build(raw_path, work_dir, site_meta=SITES):
    site_ids = [s["id"] for s in site_meta]
    con = duckdb.connect()
    con.execute("SET TimeZone = 'UTC'")
    rows_hash, counts = load(con, raw_path, work_dir, site_ids)
    build_slots(con, site_ids)
    cols = ["site", "date", "idx", "ts", "local_label", "local_hour", "state", "n_rows", "value_sum", "row_values"]
    slots = [dict(zip(cols, r)) for r in con.execute(f"SELECT {', '.join(cols)} FROM slots ORDER BY site, ts").fetchall()]
    wstats = window_stats(con)

    day_slots, day_rows, day_total = {}, {}, {}
    for s in slots:
        k = (s["site"], s["date"])
        day_slots.setdefault(k, []).append(s)
        day_rows[k] = day_rows.get(k, 0) + s["n_rows"]
        day_total[k] = day_total.get(k, 0) + (s["value_sum"] or 0)
    elig = eligibility(day_rows, day_total)
    gaps, bursts = gaps_and_bursts(slots)
    labels, prof = profiles(elig, slots)

    days_out = {}
    for site in site_ids:
        days_out[site] = []
        for d in sorted(d for s, d in day_total if s == site):
            ds, st = day_slots[(site, d)], elig[site]["status"][d]
            day_labels = [s["local_label"] for s in ds]
            days_out[site].append({
                "date": d.isoformat(), "dow": d.weekday(), "group": "works" if d >= WORKS_START else "pre",
                "holiday": HOLIDAYS.get(d), "rows": day_rows[(site, d)], "total": day_total[(site, d)],
                "share": round(day_total[(site, d)] / st["median"], 4) if st["median"] else None,
                "legacy": st["legacy"], "reason": st["reason"],
                "windows": {w["id"]: wstats[(site, d, w["id"])] for w in WINDOWS},
                "firstUtc": ds[0]["ts"].isoformat(),
                "labels": None if day_labels == labels else day_labels,
                "v": [s["value_sum"] for s in ds],
                "s": "".join(s["state"] for s in ds),
                "dups": [{"i": s["idx"], "values": s["row_values"]} for s in ds if s["state"] in ("d", "c")],
                "burst": sorted(i for (bs, bd, i) in bursts if bs == site and bd == d),
                "gaps": [{k: g[k] for k in ("from", "fromIdx", "count", "next")}
                         for g in gaps if g["site"] == site and g["date"] == d],
            })

    def burst_list(site):
        out = []
        for bs, bd, i in sorted(bursts):
            if bs == site:
                s = day_slots[(bs, bd)][i]
                out.append({"date": bd.isoformat(), "label": s["local_label"], "value": s["value_sum"],
                            "legacy": elig[bs]["status"][bd]["legacy"]})
        return out

    return {
        "sites": [{**m, "preMedian": elig[m["id"]]["preMedian"], "baselineMedian": elig[m["id"]]["baselineMedian"],
                   "stateCounts": {c: sum(day["s"].count(c) for day in days_out[m["id"]]) for c in "ozmncdx"},
                   "bursts": burst_list(m["id"])}
                  for m in site_meta],
        "windows": WINDOWS,
        "works": WORKS,
        "summary": summarize(elig, wstats),
        "profileLabels": labels,
        "profiles": prof,
        "days": days_out,
        "input": {"rowsSha256": rows_hash, **counts},
    }


def provenance(raw_path, result):
    file_hash = hashlib.sha256(Path(raw_path).read_bytes()).hexdigest()
    return {
        "provider": "Olomoucký kraj – otevřená data, síť EnCLOD (UPOL)",
        "layer": "počty průjezdů automobilů dopravními profily v Olomouci",
        "layerInternalName": "DOPR_UPOL_ENCLOD_dopravni_profily_Olomouc_prujezdy",
        "countsUrl": COUNTS_URL, "profilesUrl": PROFILES_URL,
        "inputFile": Path(raw_path).name, "fileSha256": file_hash,
        "matchesSharedSnapshot": file_hash == SNAPSHOT_FILE_SHA256,
        **result["input"], "pinnedRowsSha256": PINNED_ROWS_SHA256,
        "extractUtc": list(EXTRACT_UTC), "dates": [FIRST_DATE.isoformat(), LAST_DATE.isoformat()],
        "field": "INTENZITA",
        "unit": "vozidla za 15 minut, oba směry dohromady (VJEZD + |VYJEZD|)",
    }


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--raw", required=True, help="raw EnCLOD rows (shared cache or fetch_enclod.py output); read only")
    ap.add_argument("--out", default=str(ROOT / "public" / "data" / "replay.json"))
    ap.add_argument("--work", default=str(ROOT / "data" / "work"))
    ap.add_argument("--allow-unpinned", action="store_true", help="accept input rows that differ from the pinned hash")
    a = ap.parse_args(argv)
    result = build(a.raw, Path(a.work))
    if result["input"]["rowsSha256"] != PINNED_ROWS_SHA256 and not a.allow_unpinned:
        sys.exit(f"input rows for the two sites changed: sha256 {result['input']['rowsSha256']} "
                 f"(pinned {PINNED_ROWS_SHA256}, {result['input']['rowsUsed']} rows). "
                 "Compare against the pinned extract before re-running with --allow-unpinned.")
    result["source"] = provenance(a.raw, result)
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":"), default=str) + "\n")
    for site in SITES:
        print(site["name"])
        for w in WINDOWS:
            for rule in RULES:
                r = result["summary"][site["id"]][w["id"]][rule]
                fmt = lambda g: "n/a" if r[g]["mean"] is None else f"{r[g]['mean']:.1f}"
                pct = "n/a" if r["pct"] is None else f"{r['pct']:+.1f} %"
                print(f"  {w['label']:>8} {rule:8} {fmt('pre'):>8} -> {fmt('works'):>8} {pct:>9}  "
                      f"days {r['pre']['n']}/{r['works']['n']}")
    print(f"wrote {out} (input rows sha256 {result['input']['rowsSha256'][:12]})")


if __name__ == "__main__":
    main()
