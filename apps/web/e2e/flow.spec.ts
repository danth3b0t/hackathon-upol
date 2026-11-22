import { impactJobSequence, mockApi } from "./api-mocks.ts";
import { expect, expectNoSeriousA11yViolations, LIVE_API, test } from "./fixtures.ts";

// Main applicant flow: search → select → step 2 → compute → result. Uses ids from e2e/TESTIDS.md.
const org = (id: string, name: string, kind: string) => ({
  id,
  name,
  short: name,
  kind,
  owner_category: kind === "reviewer" ? "mesto" : null,
});
const APPLICANT = org("stavby-hana", "Stavby Haná s.r.o.", "applicant");
const REVIEWER = org("mesto-olomouc", "Statutární město Olomouc", "reviewer");
const CLOSURE = {
  id: 101,
  ref_no: null,
  title: "Rekonstrukce vodovodu – Tylova",
  status: "draft",
  time_label: "planned",
  date_from: "2027-05-03",
  date_to: "2027-05-28",
  days: [1, 2, 3, 4, 5, 6, 7],
  hour_from: 7,
  hour_to: 18,
  edges: ["1354186687"],
  length_m: 44.8,
  net_sha256: "x",
  network_changed: false,
  revision: 1,
  applicant: {
    org: APPLICANT,
    contact: { name: "Jana Dvořáková", email: null, phone: null },
    contact_locked: false,
  },
  reviewer: REVIEWER,
  owners: [{ category: "mesto", label: "Město Olomouc", length_m: 44.8 }],
  decision: null,
  history: [],
  can: { edit: true, submit: true, withdraw: false, delete: true, decide: false },
  created_at: "2027-04-12T08:00:00+02:00",
  updated_at: "2027-04-12T08:00:00+02:00",
};
const DAY = {
  date: "2027-05-03",
  day_type: "weekday",
  holiday: null,
  key: "run1",
  other_closure_ids: [],
  status: "done",
  error: null,
  result_url: "/api/impact-runs/run1",
  summary: {
    calibrated: false,
    veh_hours_delta: 412,
    lost: 0,
    lost_veh_h: 0,
    depart_on_closed: 0,
    no_detour: 0,
    teleports_extra: 0,
    exposure_vehicles: 900,
    lost_trips: false,
    no_exposure: false,
    streets: [{ name: "Švermova", d_flow: 140 }],
  },
};

test("applicant plans a closure and sees the modelled impact", async ({ page, isMobile }) => {
  test.skip(LIVE_API, "uses API fixtures (applicant session, fixed closure id)");
  await mockApi(page, {
    session: {
      user: {
        id: "jana-dvorakova",
        name: "Jana Dvořáková",
        initials: "JD",
        role: "applicant",
        org: APPLICANT,
      },
      today: "2027-04-12",
      demo_login: true,
    },
    "closures?*": { items: [], counts: {} },
    "POST segments/describe": {
      length_m: 44.8,
      owners: CLOSURE.owners,
      reviewer: REVIEWER,
      unknown_edges: [],
      net_sha256: "x",
    },
    "POST closures": (route) => route.fulfill({ status: 201, json: CLOSURE }),
    "closures/101": CLOSURE,
    "POST closures/101/impact": impactJobSequence(101),
    "impact-jobs/job-1": impactJobSequence(101),
    "closures/101/impact/days": [DAY],
    "POST conflicts": [
      {
        closure: { ...CLOSURE, id: 7, title: "Výměna kabelů – Velkomoravská" },
        distance_m: 180,
        overlap_days: 5,
        first_overlap: CLOSURE.date_from,
      },
    ],
  });
  await page.goto("/");
  await expect(page.getByTestId("map-ready")).toHaveAttribute("data-ready", "true");

  // Phone: the plan panel lives in the bottom sheet, opened from its peek height.
  if (isMobile) await page.getByRole("button", { name: "Zvětšit panel" }).click();
  await page.getByTestId("street-search").fill("Tylova");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("selected-segment").first()).toBeVisible();
  await page.getByRole("button", { name: "Pokračovat k termínu" }).click();

  // D-13: a nearby closure overlapping the term is flagged before computing.
  await expect(page.getByTestId("conflict-banner")).toContainText("Výměna kabelů – Velkomoravská");
  await page.getByLabel("Název práce").fill("Rekonstrukce vodovodu – Tylova");
  await page.getByRole("button", { name: "Spočítat dopad" }).click();
  await expect(page.getByTestId("compute-progress")).toBeVisible();
  // D-06: no step can be opened while the job runs; cancelling stays available.
  await expect(page.getByRole("tab", { name: /Úseky/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Zrušit výpočet" }).first()).toBeVisible();

  const result = page.getByTestId("impact-result");
  await expect(
    result.getByRole("heading", { name: /Dopad uzavírky · modelový odhad/ }),
  ).toBeVisible();
  await expect(page.getByTestId("kpi-delay")).toContainText("+412");
  await expect(page.getByTestId("submit-closure")).toBeEnabled();
  await expectNoSeriousA11yViolations(page);

  // A material term change makes the result stale: no result, Dopad locked until recomputed.
  await page.getByRole("tab", { name: /Termín/ }).click();
  await page.getByLabel("Od", { exact: true }).selectOption("6");
  await expect(page.getByTestId("result-stale")).toBeVisible();
  await expect(page.getByRole("tab", { name: /Dopad/ })).toBeDisabled();
  await expect(page.getByTestId("impact-result")).toHaveCount(0);
});
