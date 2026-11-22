// Query hooks over the generated client (packages/api-client). The generated functions resolve with
// { data, status } for every HTTP status; unwrap() turns 4xx/5xx into an ApiError so Query sees a failure.
import {
  type Closure,
  type ClosureSummary,
  type DetourJob,
  type DetourResult,
  getClosure,
  getDayState,
  getDetours,
  getEdgeOwners,
  getImpactJob,
  getImpactRun,
  getSession,
  type ImpactDay,
  type ImpactJob,
  listClosures,
  type ListClosuresParams,
  listImpactDays,
  submitDetours,
} from "@uzavirky/api-client";
import { useQuery } from "@tanstack/react-query";

export type { Closure, ClosureSummary, SessionInfo } from "@uzavirky/api-client";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  constructor(status: number, message: string, code: string | null = null) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function unwrap<T>(p: Promise<{ data: unknown; status: number }>): Promise<T> {
  const res = await p;
  if (res.status >= 400) {
    const body = res.data as { detail?: unknown; code?: string } | null;
    const detail = typeof body?.detail === "string" ? body.detail : `HTTP ${res.status}`;
    throw new ApiError(res.status, detail, body?.code ?? null);
  }
  return res.data as T;
}

/** Static JSON from public/ (network, traffic, GEH). */
export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { signal, headers: { accept: "application/json" } });
  if (!res.ok) throw new ApiError(res.status, `${res.status} ${path}`);
  return (await res.json()) as T;
}

export function useSession() {
  return useQuery({
    queryKey: ["/api/session"],
    queryFn: ({ signal }) =>
      unwrap<import("@uzavirky/api-client").SessionInfo>(getSession({ signal })),
    staleTime: 60_000,
    retry: false,
  });
}

/** Closures in [from, to]; default statuses on the server: pending + approved (+ own drafts). */
export function useClosures(params: ListClosuresParams, enabled = true) {
  return useQuery({
    queryKey: ["/api/closures", params],
    queryFn: ({ signal }) =>
      unwrap<{ items: import("@uzavirky/api-client").Closure[]; counts: Record<string, number> }>(
        listClosures(params, { signal }),
      ),
    staleTime: 30_000,
    enabled,
  });
}

/** Which approved closures are in force on a date and whether a scenario run exists for it. */
export function useDayState(date: string, hour: number) {
  return useQuery({
    queryKey: ["/api/day-state", date, hour],
    queryFn: ({ signal }) =>
      unwrap<import("@uzavirky/api-client").DayState>(getDayState({ date, hour }, { signal })),
    staleTime: 30_000,
    retry: false,
  });
}

/** Road owner per edge (for the owner chip on the segment card and the reviewer). */
export function useEdgeOwners() {
  return useQuery({
    queryKey: ["/api/segments/owners"],
    queryFn: ({ signal }) =>
      unwrap<import("@uzavirky/api-client").EdgeOwners>(getEdgeOwners({ signal })),
    staleTime: Infinity,
    retry: false,
  });
}

export type Summary = Pick<ClosureSummary, "id" | "title" | "date_from" | "date_to" | "days">;

export function useClosure(id: number | undefined) {
  return useQuery({
    queryKey: ["/api/closures", id],
    queryFn: ({ signal }) => unwrap<Closure>(getClosure(id!, { signal })),
    enabled: id != null,
  });
}

/** Impact job, polled every second until it ends (SSE is the API's push channel; polling is enough here). */
export function useImpactJob(jobId: string | null) {
  return useQuery({
    queryKey: ["/api/impact-jobs", jobId],
    queryFn: ({ signal }) => unwrap<ImpactJob>(getImpactJob(jobId!, { signal })),
    enabled: !!jobId,
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s === "queued" || s === "running" ? 1000 : false;
    },
    retry: false,
  });
}

/** Per-day impact state for the closure's term (D-07 day strip). */
export function useImpactDays(closureId: number | undefined, poll = false) {
  return useQuery({
    queryKey: ["/api/closures", closureId, "impact/days"],
    queryFn: ({ signal }) => unwrap<ImpactDay[]>(listImpactDays(closureId!, undefined, { signal })),
    enabled: closureId != null,
    refetchInterval: poll ? 2000 : false,
  });
}

export interface ImpactRunResult {
  edges: string[];
  flow: number[][];
  speed: (number | null)[][];
  freeSpeed: number[];
  key: string;
  delta?: { vehHours: number; flow: number[][] };
}

/** Full simulation result of a day group (~3 MB, immutable). */
export function useImpactRun(key: string | null | undefined) {
  return useQuery({
    queryKey: ["/api/impact-runs", key],
    queryFn: ({ signal }) => unwrap<ImpactRunResult>(getImpactRun(key!, { signal })),
    enabled: !!key,
    staleTime: Infinity,
    gcTime: 5 * 60_000,
  });
}

export type DetourState =
  | { kind: "result"; result: DetourResult }
  | { kind: "pending"; job: DetourJob }
  | { kind: "error" };

/** Detours for the selected edges; 'waiting' moves the job to the front, then polls until done. */
export function useDetours(edges: string[], enabled = true) {
  return useQuery({
    queryKey: ["/api/detours", edges],
    queryFn: async ({ signal }): Promise<DetourState> => {
      const r = await submitDetours({ edges, priority: "waiting" }, { signal });
      if (r.status === 200) return { kind: "result", result: r.data as DetourResult };
      if (r.status === 202) {
        const job = r.data as DetourJob;
        if (!job.key) return { kind: "pending", job };
        const g = await getDetours(job.key, { signal });
        if (g.status === 200) return { kind: "result", result: g.data as DetourResult };
        if (g.status === 202) return { kind: "pending", job: g.data as DetourJob };
        return { kind: "pending", job };
      }
      return { kind: "error" };
    },
    enabled: enabled && edges.length > 0,
    refetchInterval: (q) => (q.state.data?.kind === "pending" ? 2000 : false),
    staleTime: Infinity,
    retry: false,
  });
}

/** Fire-and-forget prefetch of detours for a draft selection (server dedupes and drops superseded drafts). */
export function prefetchDetours(edges: string[]) {
  if (edges.length) void submitDetours({ edges, priority: "draft" }).catch(() => {});
}
