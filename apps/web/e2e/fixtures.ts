import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";

export const LIVE_API = process.env.E2E_LIVE_API === "1";

// Every test starts with /api answered by a 503 unless E2E_LIVE_API=1; tests register their own mocks on top
// (later page.route handlers win).
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, run) => {
    if (!LIVE_API) {
      await page.route("**/api/**", (route) =>
        route.fulfill({ status: 503, json: { error: "API není v testu dostupné" } }),
      );
    }
    await run(page);
  },
});

/** Fails on serious or critical WCAG 2.0/2.1/2.2 A+AA violations. */
export async function expectNoSeriousA11yViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const blocking = violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map(
      (v) =>
        `${v.impact} ${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`,
    );
  expect(blocking).toEqual([]);
}

export { expect };
