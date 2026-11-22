import type { Page } from "@playwright/test";
import { mockApi } from "./api-mocks.ts";
import { expect, expectNoSeriousA11yViolations, LIVE_API, test } from "./fixtures.ts";

// Applicant shares a computed draft → reviewer approves in "K posouzení" → applicant sees the provenance.
// A small stateful /api mock stands in for the server: like the real API, it takes who recorded a decision from the
// session, never from the request body.
const org = (id: string, name: string, kind: string) => ({
  id,
  name,
  short: name,
  kind,
  owner_category: null,
});
const APPLICANT = org("stavby-hana", "Stavby Haná s.r.o.", "applicant");
const REVIEWER = org("mesto-olomouc", "Statutární město Olomouc", "reviewer");
const USERS = {
  applicant: {
    id: "jana-dvorakova",
    name: "Jana Dvořáková",
    initials: "JD",
    role: "applicant",
    org: APPLICANT,
  },
  reviewer: {
    id: "petr-novak",
    name: "Petr Novák",
    initials: "PN",
    role: "reviewer",
    org: REVIEWER,
  },
};
const EDGE = "1354186687";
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
    streets: [],
  },
};

function server(extra: Record<string, unknown> = {}) {
  let who: keyof typeof USERS = "applicant";
  const decisionBodies: unknown[] = [];
  const c: Record<string, any> = {
    id: 101,
    ref_no: null,
    title: "Rekonstrukce vodovodu – Tylova",
    status: "draft",
    time_label: null,
    date_from: "2027-05-03",
    date_to: "2027-05-28",
    days: [1, 2, 3, 4, 5, 6, 7],
    hour_from: 7,
    hour_to: 18,
    edges: [EDGE],
    length_m: 120,
    net_sha256: "x",
    network_changed: false,
    revision: 1,
    applicant: {
      org: APPLICANT,
      contact: { name: "Jana Dvořáková", email: "jana@example.test", phone: "+420 585 000 142" },
      contact_locked: false,
    },
    reviewer: REVIEWER,
    owners: [],
    decision: null,
    history: [
      {
        at: "2027-04-12T08:00:00+02:00",
        kind: "created",
        actor: { role: "applicant", org: APPLICANT, name: null },
        note: null,
      },
    ],
    created_at: "2027-04-12T08:00:00+02:00",
    updated_at: "2027-04-12T08:00:00+02:00",
    ...extra,
  };
  const view = () => {
    const owner = who === "applicant";
    const reviewer = who === "reviewer";
    return {
      ...c,
      can: {
        edit: owner && c.status === "draft",
        delete: owner && c.status === "draft",
        submit: owner && c.status === "draft",
        withdraw: owner && ["pending", "approved"].includes(c.status),
        decide: c.status === "pending" && (owner || reviewer),
      },
    };
  };
  const visible = () => who === "applicant" || c.status !== "draft";
  return {
    as: (u: keyof typeof USERS) => (who = u),
    decisionBodies,
    install: (page: Page) =>
      mockApi(page, {
        "closures?*": (route) =>
          route.fulfill({ json: { items: visible() ? [view()] : [], counts: {} } }),
        "closures/101": (route) => route.fulfill({ json: view() }),
        "closures/101/impact/days": [DAY],
        "POST closures/101/submit": (route) => {
          Object.assign(c, { status: "pending", ref_no: "VZOR-2027/0142", revision: 2 });
          c.history.push({
            at: "2027-04-12T09:00:00+02:00",
            kind: "submitted",
            actor: { role: "applicant", org: APPLICANT, name: null },
            note: null,
          });
          return route.fulfill({ json: view() });
        },
        "POST closures/101/decision": (route) => {
          const body = route.request().postDataJSON();
          decisionBodies.push(body);
          if (c.decision)
            return route.fulfill({
              status: 409,
              json: { detail: "Rozhodnutí už bylo zaznamenáno.", code: "already_decided" },
            });
          const u = USERS[who];
          c.decision = {
            result: body.result,
            decided_on: body.decided_on ?? "2027-04-12",
            reference: body.reference,
            comment: body.comment,
            recorded_by: { role: who, org: u.org, name: u.name },
            recorded_at: "2027-04-12T10:00:00+02:00",
          };
          Object.assign(c, { status: body.result, time_label: "planned", revision: 3 });
          c.history.push({
            at: "2027-04-12T10:00:00+02:00",
            kind: "decided",
            actor: { role: who, org: u.org, name: u.name },
            note: body.comment,
          });
          return route.fulfill({ json: view() });
        },
      }).then(() =>
        // The session follows `who` (switching users = a new session, then a reload).
        page.route("**/api/session", (route) =>
          route.fulfill({ json: { user: USERS[who], today: "2027-04-12", demo_login: true } }),
        ),
      ),
  };
}

test("applicant shares, reviewer approves, applicant sees who recorded the decision", async ({
  page,
  isMobile,
}) => {
  test.skip(LIVE_API, "uses the stateful API mock");
  test.skip(isMobile, "the Uzavírky tab is desktop-only so far");
  const api = server();
  await api.install(page);

  // 1 · Applicant: result of the computed draft → share (D-07 → D-08).
  const seg = encodeURIComponent(JSON.stringify([EDGE]));
  await page.goto(`/?tab=plan&closure=%22101%22&seg=${seg}&step=3&date=2027-05-03`);
  const share = page.getByRole("button", { name: "Uložit a sdílet s posuzovatelem" });
  await expect(share).toBeEnabled();
  await share.click();
  const shared = page.getByTestId("shared-confirmation");
  await expect(shared).toContainText("Sdíleno s posuzovatelem");
  await expect(shared.getByTestId("status-badge")).toHaveAttribute("data-status", "pending");
  await expect(shared.getByTestId("ref-no")).toHaveText("VZOR-2027/0142");
  await expect(shared).toContainText("Statutární město Olomouc");
  await expect(shared).toContainText("datovou schránkou nebo e-mailem");
  await expect(shared.getByTestId("multi-owner-note")).toHaveCount(0);
  await expect(page.getByText("Uzavírka je sdílena s posuzovatelem")).toBeVisible();

  // 2 · Reviewer: K posouzení → detail → Schváleno with č. j. and comment → confirm (D-09, D-10).
  api.as("reviewer");
  await page.goto("/?tab=uzavirky");
  await expect(page.getByRole("button", { name: "K posouzení (1)" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByTestId("closure-row").filter({ hasText: "Tylova" }).getByRole("button").click();
  const detail = page.getByTestId("closure-detail");
  await expect(detail).toHaveAttribute("data-status", "pending");
  await expect(detail).toContainText("Jana Dvořáková");
  await expect(detail.getByTestId("kpi-delay")).toContainText("+412");
  await detail.getByLabel("Č. j. rozhodnutí (nepovinné)").fill("MMOL/OD/1234/2027");
  await detail.getByLabel("Komentář pro žadatele (nepovinné)").fill("Dodržte dopravní značení.");
  await detail.getByRole("button", { name: "Schváleno" }).click();
  const dialog = page.getByTestId("decision-dialog");
  await expect(dialog).toContainText(
    "Zaznamenal posuzovatel · Statutární město Olomouc · 12.\u00A04.\u00A02027",
  );
  await dialog.getByRole("button", { name: "Potvrdit – Schváleno" }).click();
  await expect(dialog).toBeHidden();
  await expect(detail).toHaveAttribute("data-status", "approved");
  expect(api.decisionBodies).toEqual([
    { result: "approved", reference: "MMOL/OD/1234/2027", comment: "Dodržte dopravní značení." },
  ]);

  // 3 · Applicant: Moje uzavírky → Rozhodnuté → detail shows the result and its provenance (D-12).
  api.as("applicant");
  await page.goto("/?tab=uzavirky");
  await page.getByRole("button", { name: "Rozhodnuté (1)" }).click();
  const row = page.getByTestId("closure-row").filter({ hasText: "Tylova" });
  await expect(row).toHaveAttribute("data-status", "approved");
  await expect(row).toContainText("Plánovaná");
  await row.getByRole("button").click();
  await expect(detail.getByTestId("decision-provenance")).toHaveText(
    "Zaznamenal posuzovatel · Statutární město Olomouc · 12.\u00A04.\u00A02027",
  );
  await expect(detail.getByTestId("decision-record")).toContainText("Dodržte dopravní značení.");
  await expect(detail.getByTestId("status-timeline")).toContainText("Schváleno");
  // Already decided: the applicant can no longer record a decision, only withdraw.
  await expect(detail.getByRole("button", { name: "Zaznamenat rozhodnutí" })).toHaveCount(0);
  await expect(detail.getByTestId("withdraw-closure")).toBeVisible();
  await expectNoSeriousA11yViolations(page);
});

test("sections of several road owners show a neutral note next to the fallback reviewer", async ({
  page,
  isMobile,
}) => {
  test.skip(LIVE_API, "uses the stateful API mock");
  test.skip(isMobile, "the Uzavírky tab is desktop-only so far");
  await server({ multi_owner: true }).install(page);
  const seg = encodeURIComponent(JSON.stringify([EDGE]));
  await page.goto(`/?tab=plan&closure=%22101%22&seg=${seg}&step=3&date=2027-05-03`);
  const actions = page.getByTestId("draft-actions");
  await expect(actions).toContainText("Posuzovatel: Statutární město Olomouc");
  await expect(actions.getByTestId("multi-owner-note")).toHaveText("Úseky patří více vlastníkům");
  // A neutral note, not a block: sharing stays available.
  await expect(page.getByRole("button", { name: "Uložit a sdílet s posuzovatelem" })).toBeEnabled();
});
