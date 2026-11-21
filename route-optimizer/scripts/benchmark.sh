#!/usr/bin/env bash
# Runs calibration variants in parallel (dry: nothing is written). For each variant prints one JSON summary line
# and writes the log with per-station cross-validated predictions to $OUT/<n>.log (OUT defaults to /tmp/benchmark).
# A variant is '<json>' or '<json>@<data bundle path>' to benchmark another data build.
# The variant with the lowest cross-validated error is selected; outer validation results are only reported.
cd "$(dirname "$0")/.."
OUT=${OUT:-/tmp/benchmark}
mkdir -p "$OUT"
n=0
for v in "$@"; do
  n=$((n + 1))
  json="${v%@*}"; data=""
  [[ "$v" == *@* ]] && data="--data ${v##*@}"
  ( node scripts/calibrate.ts --dry --dump --variant "$json" $data > "$OUT/$n.log" 2>&1; grep '^BENCH ' "$OUT/$n.log" | sed 's/^BENCH //' ) &
done
wait
