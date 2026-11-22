// Query hooks over the generated client (packages/api-client). The generated functions resolve with
// { data, status } for every HTTP status; unwrap() turns 4xx/5xx into an ApiError so Query sees a failure.
import {
  type ClosureSummary,
  getDayState,
  getEdgeOwners,
  getSession,
  listClosures,
  type ListClosuresParams,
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
