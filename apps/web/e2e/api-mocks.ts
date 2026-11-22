import type { Page, Route } from "@playwright/test";

// JSON stubs for /api in e2e (registered after the 503 catch-all in fixtures.ts, so they win).
// Shapes follow packages/api-client/openapi.json; keep fixtures minimal and add fields when a spec needs them.
type Handler = (route: Route) => unknown;

export async function mockApi(
  page: Page,
  routes: Record<string, Handler | Record<string, unknown> | unknown[]>,
) {
  for (const [pattern, reply] of Object.entries(routes)) {
    const [method, path] = pattern.includes(" ") ? pattern.split(" ", 2) : ["GET", pattern];
    await page.route(`**/api/${path}`, (route) => {
      if (route.request().method() !== method) return route.fallback();
      return typeof reply === "function"
        ? (reply as Handler)(route)
        : route.fulfill({ json: reply });
    });
  }
}

/** Impact job that reports running, then done, on successive polls. */
export function impactJobSequence(closureId: number, steps = [0.3, 0.7, 1]) {
  let i = 0;
  return (route: Route) => {
    const progress = steps[Math.min(i++, steps.length - 1)]!;
    const done = progress >= 1;
    return route.fulfill({
      status: route.request().method() === "POST" ? 202 : 200,
      json: {
        id: "job-1",
        closure_id: closureId,
        revision: 1,
        focus_date: null,
        status: done ? "done" : "running",
        progress,
        elapsed_s: i * 2,
        groups_done: done ? 1 : 0,
        groups_total: 1,
        error: null,
        groups: [],
      },
    });
  };
}
