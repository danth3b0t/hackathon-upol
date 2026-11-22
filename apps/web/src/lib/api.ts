// Thin fetch helpers for endpoints the generated client (packages/api-client) does not cover yet.
// Replace with orval hooks as soon as apps/api exports them; the shapes follow mvp-research/04 §6 in snake_case.
import { useQuery } from "@tanstack/react-query";

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, {
    signal,
    headers: { accept: "application/json" },
    credentials: "same-origin",
  });
  if (!res.ok) throw new ApiError(res.status, `${res.status} ${path}`);
  return (await res.json()) as T;
}

export type ClosureStatus = "draft" | "pending" | "approved" | "rejected" | "withdrawn";

export interface ClosureSummary {
  id: string;
  title: string;
  status: ClosureStatus;
  date_from: string;
  date_to: string;
  days?: number[];
  window?: [number, number];
  applicant?: { org: { id: string; name: string } };
}

export interface Session {
  user: {
    id: string;
    name: string;
    initials: string;
    org: { id: string; name: string; kind: string };
  } | null;
}

export function useSession() {
  return useQuery({
    queryKey: ["session"],
    queryFn: ({ signal }) => apiGet<Session>("/api/session", signal),
    staleTime: 60_000,
    retry: false,
  });
}

/** Closures active in [from, to] (pending + approved, plus own drafts when signed in). */
export function useClosures(from: string, to: string, status = "pending,approved") {
  return useQuery({
    queryKey: ["closures", from, to, status],
    queryFn: ({ signal }) =>
      apiGet<{ items: ClosureSummary[] }>(
        `/api/closures?${new URLSearchParams({ from, to, status })}`,
        signal,
      ).then((r) => r.items),
    staleTime: 30_000,
  });
}
