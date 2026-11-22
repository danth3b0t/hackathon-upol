// The running impact job per closure survives reloads of the tab (sessionStorage), not of the browser.
const key = (closureId: number) => `impact-job:${closureId}`;

export function rememberJob(closureId: number, jobId: string) {
  sessionStorage.setItem(key(closureId), jobId);
}
export function recallJob(closureId: number): string | null {
  return sessionStorage.getItem(key(closureId));
}
export function forgetJob(closureId: number) {
  sessionStorage.removeItem(key(closureId));
}
