#!/bin/sh
# Review server: builds a ref (default dan/core) in its own worktree and serves it in production mode on 8790 with a
# fresh database and the real simulation runner. Stops the previous instance first. Rerun after every merge.
#
#   sh scripts/review-server.sh            # dan/core
#   REF=mvp/web sh scripts/review-server.sh
#   sh scripts/review-server.sh stop
#
# Env: REF (dan/core), PORT (8790), REVIEW_DIR (worktree, default ../hackathon-upol__worktrees/review),
#      DATA (simulation artefacts), TILES (olomouc.pmtiles to copy into the build).
set -eu

REF=${REF:-dan/core}
PORT=${PORT:-8790}
repo=$(git -C "$(dirname "$0")" rev-parse --path-format=absolute --git-common-dir)
main=$(dirname "$repo")
REVIEW_DIR=${REVIEW_DIR:-$(dirname "$main")/hackathon-upol__worktrees/review}
DATA=${DATA:-$main/apps/sim/data}
TILES=${TILES:-$main/packages/map/tiles/olomouc.pmtiles}
state=${TMPDIR:-/tmp}/uzavirky-review-$PORT
log=$state/server.log

stop() {
  if [ -f "$state/pid" ]; then
    kill "$(cat "$state/pid")" 2>/dev/null || true
    rm -f "$state/pid"
  fi
  # uv runs uvicorn as a child: also stop whatever still listens on the port.
  pids=$(lsof -nP -t -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null || true)
  [ -n "$pids" ] && kill $pids 2>/dev/null || true
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1 || return 0
    sleep 0.5
  done
  echo "review: port $PORT still busy" >&2
  exit 1
}

if [ "${1:-}" = "stop" ]; then
  stop
  echo "review: stopped"
  exit 0
fi

mkdir -p "$state"
stop

# Worktree pinned to the ref (detached, so it never blocks a branch checkout elsewhere).
if [ ! -d "$REVIEW_DIR" ]; then
  git -C "$main" worktree add --detach "$REVIEW_DIR" "$REF"
fi
cd "$REVIEW_DIR"
git checkout -q --detach "$REF"
git reset -q --hard "$REF"
git clean -qfd -e apps/sim/data -e apps/web/public/tiles -e node_modules -e .venv
echo "review: $REF at $(git rev-parse --short HEAD)"

ln -sfn "$DATA" apps/sim/data
if [ -f "$TILES" ]; then
  mkdir -p apps/web/public/tiles
  cp "$TILES" apps/web/public/tiles/olomouc.pmtiles
else
  echo "review: no basemap at $TILES (map without basemap)" >&2
fi

vp install --frozen-lockfile >"$state/install.log" 2>&1 || { cat "$state/install.log"; exit 1; }
(cd apps/api && uv sync --locked -q)
(cd apps/sim/pipeline && uv sync --locked -q)
vp run --no-cache @uzavirky/web#build >"$state/build.log" 2>&1 || { tail -40 "$state/build.log"; exit 1; }

# Fresh state per start: database and the API's run index (simulation results stay cached in apps/sim/data).
rm -rf "$state/var"
mkdir -p "$state/var"
cd apps/api
PLANNER_ENV=demo PLANNER_DEMO_LOGIN=1 PLANNER_SESSION_SECRET=$(openssl rand -hex 32) \
  PLANNER_DB_PATH="$state/var/app.db" PLANNER_CACHE_DIR="$state/var/cache" \
  PLANNER_WEB_DIST="$REVIEW_DIR/apps/web/dist" PLANNER_SIM_RUNNER=subprocess \
  nohup uv run uvicorn --factory planner_api.main:app --host 127.0.0.1 --port "$PORT" >"$log" 2>&1 &
echo $! >"$state/pid"

for _ in $(seq 1 60); do
  if curl -sf "http://127.0.0.1:$PORT/api/health" >/dev/null; then
    echo "review: http://127.0.0.1:$PORT ($(git rev-parse --short HEAD)), log $log"
    exit 0
  fi
  sleep 1
done
echo "review: server did not come up, last log lines:" >&2
tail -30 "$log" >&2
exit 1
