import { expect, expectNoSeriousA11yViolations, test } from "./fixtures.ts";

test("app shell loads with the Czech title and no serious a11y violations", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Plánovač uzavírek · Olomouc");
  await expect(
    page.getByRole("heading", { level: 1, name: "Plánovač uzavírek · Olomouc" }),
  ).toBeVisible();
  await expect(
    page.getByTestId(testInfo.project.name === "phone" ? "bottom-sheet" : "panel"),
  ).toBeVisible();
  await expectNoSeriousA11yViolations(page);
});

test("static map data is served", async ({ request }) => {
  for (const path of [
    "network.geojson",
    "traffic/base.json",
    "sensors.json",
    "count-comparison.json",
  ]) {
    const res = await request.get(`/data/${path}`);
    expect(res.ok(), path).toBe(true);
  }
});
