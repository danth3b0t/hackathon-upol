// Pre-warms the simulation and detour caches through the running API before the demo.
//
//   vp run demo:prewarm                         # every closure the demo accounts can see
//   vp run demo:prewarm --closures 3,7 --dates 2027-05-03..2027-05-28,2027-06-05 [--skip-detours]
//
// --dates warms the map's day state: POST /api/day-runs per date (a full-day run with the approved closures in
// force; dates without any are the static base and need nothing), then waits for each distinct run.
// Impact jobs (SUMO) and detours (Valhalla, serialised ≥ 1.1 s per call in the API) run concurrently.
// Detours that end with an "error" status are not cached by the API, so they count as failures here.
// Needs the API on API_URL (default http://127.0.0.1:${API_PORT:-8780}) with PLANNER_DEMO_LOGIN=1.
// Impact runs are cached by content key on disk, so warming them as any permitted demo user warms them for all.
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    closures: { type: "string" }, // comma-separated closure ids; default: all assessable by demo users
    dates: { type: "string" }, // comma-separated ISO dates or inclusive ranges a..b, for POST /api/day-runs
    timeout: { type: "string", default: "1800" }, // seconds per job
    "skip-detours": { type: "boolean", default: false },
  },
});
const API = process.env.API_URL ?? `http://127.0.0.1:${process.env.API_PORT ?? 8780}`;
const timeoutMs = Number(values.timeout) * 1000;
const wantedIds = values.closures ? new Set(values.closures.split(",").map(Number)) : null;
const TERMINAL = new Set(["done", "error", "cancelled"]);
// Day-run statuses after which nothing more happens (schemas.RunStatus).
const RUN_TERMINAL = new Set(["done", "error", "cancelled", "missing", "unavailable"]);
const t0 = Date.now();

function expandDates(spec: string | undefined): string[] {
  const out: string[] = [];
  for (const part of spec?.split(",").filter(Boolean) ?? []) {
    const [a, b = a] = part.split("..");
    const from = new Date(`${a}T00:00:00Z`);
    const to = new Date(`${b}T00:00:00Z`);
    if (Number.isNaN(+from) || Number.isNaN(+to) || to < from)
      fail(`invalid date or range: ${part}`);
    for (let d = from; d <= to; d = new Date(+d + 86_400_000))
      out.push(d.toISOString().slice(0, 10));
  }
  return [...new Set(out)];
}
const dates = expandDates(values.dates);
type DayState = {
  date: string;
  snapshot: "base" | "scenario";
  run_key: string | null;
  run_status: string | null;
  run_error?: string | null;
};

type Job = {
  id: string;
  closure_id: number;
  status: string;
  progress: number;
  error: string | null;
};
type Closure = { id: number; title: string; date_from: string; edges: string[] };
// detour-requirements.md §4 output; only the fields read here.
type DetourResult = {
  key: string;
  legs: {
    road: string;
    direction: string;
    results: Record<string, { status: string; message?: string }>;
  }[];
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

class Session {
  cookie = "";
  async call<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<{ status: number; data: T }> {
    const res = await fetch(API + path, {
      method,
      headers: {
        "content-type": "application/json",
        ...(this.cookie ? { cookie: this.cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0]!;
    const text = await res.text();
    let data: unknown = text || null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      // non-JSON body (e.g. a plain 500): keep the text for the log
    }
    return { status: res.status, data: data as T };
  }
}

function fail(msg: string): never {
  console.error(`prewarm: ${msg}`);
  process.exit(1);
}

async function waitFor(s: Session, job: Job): Promise<Job> {
  const t0 = Date.now();
  while (!TERMINAL.has(job.status)) {
    if (Date.now() - t0 > timeoutMs) fail(`job ${job.id} (closure ${job.closure_id}) timed out`);
    await sleep(2000);
    const res = await s.call<Job>("GET", `/api/impact-jobs/${job.id}`);
    if (res.status !== 200) fail(`job ${job.id}: HTTP ${res.status}`);
    job = res.data;
    process.stdout.write(
      `\r  closure ${job.closure_id}: ${job.status} ${Math.round(job.progress * 100)} %   `,
    );
  }
  process.stdout.write("\n");
  return job;
}

const health = await fetch(`${API}/api/health`).catch(() => null);
if (!health?.ok) fail(`API not reachable at ${API}`);

const anon = new Session();
const users = await anon.call<{ id: string; name: string }[]>("GET", "/api/demo-users");
if (users.status !== 200) fail("demo login is disabled (start the API with PLANNER_DEMO_LOGIN=1)");

let failed = 0;
// One job per closure, started by the first demo user allowed to assess it.
const started = new Map<number, { s: Session; job: Job }>();
const visible = new Map<number, Closure>();
for (const u of users.data) {
  const s = new Session();
  if ((await s.call("POST", "/api/session", { user_id: u.id })).status !== 200)
    fail(`login ${u.id} failed`);
  const seen = new Map<number, Closure>();
  for (const q of ["mine=true", "review=true"]) {
    const list = await s.call<{ items: Closure[] }>("GET", `/api/closures?${q}`);
    for (const c of list.status === 200 ? list.data.items : []) seen.set(c.id, c);
  }
  for (const c of seen.values()) if (!wantedIds || wantedIds.has(c.id)) visible.set(c.id, c);
  for (const c of seen.values()) {
    if (started.has(c.id) || (wantedIds && !wantedIds.has(c.id))) continue;
    const res = await s.call<Job>("POST", `/api/closures/${c.id}/impact`, { focus_date: null });
    if (res.status === 202) {
      console.log(`started closure ${c.id} "${c.title}" as ${u.name}`);
      started.set(c.id, { s, job: res.data });
    } else if (res.status !== 403) {
      failed++;
      console.error(`closure ${c.id}: HTTP ${res.status} ${JSON.stringify(res.data)}`);
    }
  }
}
for (const id of wantedIds ?? []) if (!started.has(id)) fail(`closure ${id} could not be started`);

// Day runs: start them all now (they queue behind/alongside the impact jobs), wait for them after the jobs.
const dayRuns = new Map<string, string[]>(); // run_key → dates
let baseDays = 0;
for (const d of dates) {
  const res = await anon.call<DayState>("POST", "/api/day-runs", { date: d });
  if (res.status !== 202 && res.status !== 200) {
    failed++;
    console.error(`day-run ${d}: HTTP ${res.status} ${JSON.stringify(res.data)}`);
  } else if (res.data.snapshot === "base" || !res.data.run_key) {
    baseDays++;
  } else {
    dayRuns.set(res.data.run_key, [...(dayRuns.get(res.data.run_key) ?? []), d]);
  }
}
if (dates.length) {
  console.log(`day-runs: ${dates.length} dates → ${dayRuns.size} runs, ${baseDays} base-only days`);
}

// Detours: submit every closure at backfill priority, then poll each key until the result is cached.
async function detourFor(c: Closure): Promise<boolean> {
  const body = { edges: c.edges, priority: "backfill" };
  let res = await anon.call<DetourResult | { detail?: string }>("POST", "/api/detours", body);
  for (let i = 0; res.status === 429 && i < 30; i++) {
    await sleep(5000);
    res = await anon.call("POST", "/api/detours", body);
  }
  if (res.status !== 200 && res.status !== 202) {
    console.error(`detours closure ${c.id}: HTTP ${res.status} ${JSON.stringify(res.data)}`);
    return false;
  }
  if (res.status === 202) {
    const k = await anon.call<{ key: string }>("POST", "/api/detours/key", { edges: c.edges });
    if (k.status !== 200)
      return (console.error(`detours closure ${c.id}: key HTTP ${k.status}`), false);
    const t0 = Date.now();
    do {
      if (Date.now() - t0 > timeoutMs)
        return (console.error(`detours closure ${c.id}: timed out`), false);
      await sleep(3000);
      res = await anon.call("GET", `/api/detours/${k.data.key}`);
    } while (res.status === 202);
    if (res.status !== 200) {
      console.error(`detours closure ${c.id}: HTTP ${res.status} ${JSON.stringify(res.data)}`);
      return false;
    }
  }
  const result = res.data as DetourResult;
  const errors = result.legs.flatMap((l) =>
    Object.entries(l.results)
      .filter(([, r]) => r.status === "error")
      .map(([cat, r]) => `${l.road} ${l.direction} ${cat}: ${r.message ?? "error"}`),
  );
  if (errors.length) console.error(`detours closure ${c.id} (${result.key}): ${errors.join("; ")}`);
  else console.log(`detours closure ${c.id} "${c.title}": cached ${result.key}`);
  return errors.length === 0;
}

// The API keeps a 503 placeholder at /api/detours/status until the detours router is mounted.
const detoursUp =
  values["skip-detours"] || (await anon.call("GET", "/api/detours/status")).status !== 503;
if (!detoursUp) {
  failed++;
  console.error("detours: not available in this API (GET /api/detours/status → 503); skipped");
}
const detours =
  values["skip-detours"] || !detoursUp
    ? Promise.resolve([])
    : (async () => {
        const ok: boolean[] = [];
        for (const c of visible.values()) ok.push(await detourFor(c));
        return ok;
      })();

for (const { s, job } of started.values()) {
  const end = await waitFor(s, job);
  if (end.status !== "done") {
    failed++;
    console.error(`closure ${end.closure_id}: ${end.status} ${end.error ?? ""}`);
  }
}

for (const [key, ds] of dayRuns) {
  const first = ds[0]!;
  const tRun = Date.now();
  let state: DayState | null = null;
  while (Date.now() - tRun < timeoutMs) {
    const res = await anon.call<DayState>("GET", `/api/day-state?date=${first}`);
    if (res.status !== 200) break;
    state = res.data;
    if (state.run_status && RUN_TERMINAL.has(state.run_status)) break;
    await sleep(2000);
  }
  const status = state?.run_status ?? "unreachable";
  const label = `day-run ${key} (${ds.length} days from ${first})`;
  if (status === "done") console.log(`${label}: done`);
  else {
    failed++;
    console.error(`${label}: ${status} ${state?.run_error ?? ""}`);
  }
}

const detourOk = await detours;
failed += detourOk.filter((ok) => !ok).length;
console.log(
  `prewarm: ${started.size} impact jobs, ${dayRuns.size} day runs, ${detourOk.length} detour closures, ` +
    `${failed} failed in ${Math.round((Date.now() - t0) / 1000)} s`,
);
process.exit(failed ? 1 : 0);
