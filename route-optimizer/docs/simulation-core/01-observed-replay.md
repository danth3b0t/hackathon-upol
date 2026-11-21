# Claude assignment 01 · Reproduce the measurements before simulating the closure

Work in `route-optimizer/`. Implement this ticket only. Its deliverable is one small command that reconstructs what two Olomouc traffic counters recorded before and during the November 2025 Velkomoravská works. Finish after demonstrating the command and its checks. All changes in this ticket belong to the measurement benchmark. Preserve the application, solver, calibration, optimizer and existing backtest.

## Inputs

Read the EnCLOD portion of `scripts/sources_counts.py` and the Velkomoravská section of `docs/closure-planning-analysis.md`. Use the original quarter-hour rows from `scripts/.cache/enclod_autumn2025.json`. The local snapshot has 79,824 rows and SHA-256 `71c826e14723478bee2f1f404a4a7a59abe72263b0b76f88b67c1c2253923727`. If the ignored cache is absent on a fresh checkout, the public regional ArcGIS query and fields are defined in `scripts/sources_counts.py`. Provide the narrow retrieval command or reuse the cache. A changed source hash deserves a reported comparison. The task needs no Vodafone data, network rebuild or simulator installation.

| Physical cross-section | Provider profile ID |
|---|---|
| 17.listopadu JIH | `eQsZv5msUDjLgqEAHMSAp4` |
| 17.listopadu Sever | `d2Hj5pr3FdEdriazkwzU3k` |

Both counters measure two-way passage volume. JIH and Sever identify two locations on the same corridor. Use the source's total `INTENZITA`. Trace one sample row to its source timestamp, local time, value, units and aggregation. Document whether the timestamp labels a bucket start or end if established. Reproduce the existing timestamp-label convention for comparability where that detail is unresolved.

## Deliverable

1. Produce a read-only input → results command. From observed dates in the extract, compare pre-works weekdays before 3 November with available works-period weekdays in November. Apply the project's weekday, Czech holiday and station-day total filters exactly for the legacy comparison. Use Europe/Prague time. Enumerate the expected dates, including those missing entirely.
2. For each site, reproduce the legacy full-day, 07:00–08:00 and 09:00–12:00 results. Sum vehicle counts per site/day/window before averaging eligible days. Report both period means, absolute change, percentage change and the separate numbers of contributing days. A zero baseline yields an undefined percentage. Keep the published historical results available.
3. For the two subdaily windows, also compute a **complete-window sensitivity** on the same eligible dates. Require one valid observation for every expected quarter-hour timestamp in that window. Print expected, present, missing, explicit-zero, null and duplicate counts or reasons at site/day/window level. A duplicate cannot create a complete window. Document how conflicting duplicates are handled. Never turn an unexplained absence into an observed zero. The legacy rule and complete-window rule estimate different quantities. Neither proves what caused missing records or how much traffic the works caused.
4. Produce a small machine-readable summary and coverage detail, from which the before/after table can be regenerated. Include source hash, local windows, units, date filters and aggregation rule. Reuse appropriate project code without changing its legacy behaviour. Include focused checks for an absent quarter versus an explicit zero, a duplicate, and UTC-to-local window assignment. Keep raw data and machine-specific paths out of version control.

## Review anchors on the local snapshot

Differences are percentages of the before-period mean. Compare after rounding to one decimal place. Investigate a mismatch against the source and document it. Never tune a filter to hit these numbers.

| Window and rule | South | North | Eligible before / during days, south and north |
|---|---:|---:|---|
| Full day, legacy | +15.3% | +15.9% | 21 / 14 at both |
| 07–08, legacy | +3.7% | −0.8% | 21 / 14 at both |
| 07–08, complete window | +13.1% | +8.1% | 20 / 13 at both |
| 09–12, legacy | +23.2% | +24.5% | 21 / 14 at both |
| 09–12, complete window | +13.5% | +14.3% | 20 / 13 south, 21 / 13 north |

On 3 November both sites pass the legacy daily-volume filter, yet neither has a recorded timestamp in 07–08. Each has only ten of twelve in 09–12. Show those rows in the coverage output. Treat these two sites and this already-inspected event as development evidence.

## Definition of done

From a second run on the same input, reproduce the same substantive output. Return the changed files, exact invocation, test results and six lines or fewer on which conclusions depend on coverage. If a source ambiguity remains, identify the affected claim and complete everything independent of it. End here and wait for a new assignment.
