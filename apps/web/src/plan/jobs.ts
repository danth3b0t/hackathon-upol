import { cancelImpactJob } from "@uzavirky/api-client";
import { useSyncExternalStore } from "react";
import { useImpactJob } from "#lib/api";
import { useAppSearch } from "#lib/search";

// The running impact job per closure survives reloads of the tab (sessionStorage), not of the browser.
const key = (closureId: number) => `impact-job:${closureId}`;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function rememberJob(closureId: number, jobId: string) {
  sessionStorage.setItem(key(closureId), jobId);
  emit();
}
export function recallJob(closureId: number): string | null {
  return sessionStorage.getItem(key(closureId));
}
export function forgetJob(closureId: number) {
  sessionStorage.removeItem(key(closureId));
  emit();
}

/** The closure's remembered job, re-rendering when it is started or forgotten anywhere. */
export function useRecalledJob(closureId: number | null) {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => (closureId ? recallJob(closureId) : null),
  );
}

/** D-06: while the impact job of the open draft runs, sections and term are locked; only "Zrušit" acts. */
export function useJobLock() {
  const { closure } = useAppSearch();
  const id = closure ? Number(closure) : null;
  const jobId = useRecalledJob(id);
  const job = useImpactJob(jobId);
  const locked = job.data?.status === "queued" || job.data?.status === "running";
  return {
    locked,
    job: job.data,
    cancel: async () => {
      if (job.data) await cancelImpactJob(job.data.id).catch(() => {});
      if (id) forgetJob(id);
    },
  };
}
