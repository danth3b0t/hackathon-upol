// Pre-warms the simulation (and later detour) caches through the running API before the demo.
//
//   vp run demo:prewarm                         # every closure the demo accounts can assess
//   vp run demo:prewarm -- --closures 3,7 --dates 2027-04-12,2027-04-17
//
// Needs the API on API_URL (default http://127.0.0.1:${API_PORT:-8780}) with PLANNER_DEMO_LOGIN=1.
// Impact runs are cached by content key on disk, so warming them as any permitted demo user warms them for all.
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    closures: { type: "string" }, // comma-separated closure ids; default: all assessable by demo users
    dates: { type: "string" }, // comma-separated ISO dates for /api/day-state
    timeout: { type: "string", default: "1800" }, // seconds per job
  },
});
const API = process.env.API_URL ?? `http://127.0.0.1:${process.env.API_PORT ?? 8780}`;
const timeoutMs = Number(values.timeout) * 1000;
const wantedIds = values.closures ? new Set(values.closures.split(",").map(Number)) : null;
const TERMINAL = new Set(["done", "error", "cancelled"]);

type Job = {
  id: string;
  closure_id: number;
  status: string;
  progress: number;
  error: string | null;
};
type Closure = { id: number; title: string; date_from: string };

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
    await new Promise((r) => setTimeout(r, 2000));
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
for (const u of users.data) {
  const s = new Session();
  if ((await s.call("POST", "/api/session", { user_id: u.id })).status !== 200)
    fail(`login ${u.id} failed`);
  const seen = new Map<number, Closure>();
  for (const q of ["mine=true", "review=true"]) {
    const list = await s.call<{ items: Closure[] }>("GET", `/api/closures?${q}`);
    for (const c of list.status === 200 ? list.data.items : []) seen.set(c.id, c);
  }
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

for (const { s, job } of started.values()) {
  const end = await waitFor(s, job);
  if (end.status !== "done") {
    failed++;
    console.error(`closure ${end.closure_id}: ${end.status} ${end.error ?? ""}`);
  }
}

for (const d of values.dates?.split(",") ?? []) {
  const res = await anon.call("GET", `/api/day-state?date=${d}`);
  console.log(`day-state ${d}: HTTP ${res.status}`);
  if (res.status >= 400) failed++;
}

// TODO(detours): once /api/detours lands, request detours for each closure here so the eager queue and the
// committed cache are filled before the demo.
console.log(`prewarm: ${started.size} closures, ${failed} failed`);
process.exit(failed ? 1 : 0);
