import { impactJobSequence, mockApi } from "./api-mocks.ts";
import { expect, expectNoSeriousA11yViolations, LIVE_API, test } from "./fixtures.ts";

// Main applicant flow: search → select → step 2 → compute → result. Uses ids from e2e/TESTIDS.md.
// FIXME until the wizard lands (web) and its fixtures exist; enable with E2E_FLOWS=1.
const READY = process.env.E2E_FLOWS === "1";

test("applicant plans a closure and sees the modelled impact", async ({ page }) => {
  test.fixme(!READY, "wizard not integrated yet; run with E2E_FLOWS=1");
  if (!LIVE_API) {
    await mockApi(page, {
      "POST closures": { id: 101 },
      "POST closures/101/impact": impactJobSequence(101),
      "impact-jobs/job-1": impactJobSequence(101),
    });
  }
  await page.goto("/");
  await expect(page.getByTestId("map-ready")).toHaveAttribute("data-ready", "true");

  await page.getByTestId("street-search").fill("Tylova");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("selected-segment").first()).toBeVisible();
  await page.getByRole("button", { name: "Pokračovat k termínu" }).click();

  await page.getByLabel("Název práce").fill("Rekonstrukce vodovodu – Tylova");
  await page.getByRole("button", { name: "Spočítat dopad" }).click();
  await expect(page.getByTestId("compute-progress")).toBeVisible();

  const result = page.getByTestId("impact-result");
  await expect(
    result.getByRole("heading", { name: /Dopad uzavírky · modelový odhad/ }),
  ).toBeVisible();
  await expect(page.getByTestId("kpi-delay").or(page.getByTestId("impact-warning"))).toBeVisible();
  await expectNoSeriousA11yViolations(page);
});
