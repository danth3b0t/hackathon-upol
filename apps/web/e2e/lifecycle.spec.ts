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
  // Who recorded the decision comes from the session (`by`), never from the body.
  const record = (by: keyof typeof USERS, body: Record<string, any>) => {
    const u = USERS[by];
    c.decision = {
      result: body.result,
      decided_on: body.decided_on ?? "2027-04-12",
      reference: body.reference ?? null,
      comment: body.comment ?? null,
      recorded_by: { role: by, org: u.org, name: u.name },
      recorded_at: "2027-04-12T10:00:00+02:00",
    };
    Object.assign(c, { status: body.result, time_label: "planned", revision: 3 });
    c.history.push({
      at: "2027-04-12T10:00:00+02:00",
      kind: "decided",
      actor: { role: by, org: u.org, name: u.name },
      note: body.comment ?? null,
    });
  };
  return {
    as: (u: keyof typeof USERS) => (who = u),
    /** A decision recorded behind the UI's back (another browser). */
    decideAs: record,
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
          record(who, body);
          return route.fulfill({ json: view() });
        },
        "POST closures/101/withdraw": (route) => {
          Object.assign(c, { status: "withdrawn", time_label: null });
          c.history.push({
            at: "2027-04-12T11:00:00+02:00",
            kind: "withdrawn",
            actor: { role: "applicant", org: APPLICANT, name: null },
            note: null,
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
  await expect(
    shared.getByRole("button", { name: "Zaznamenat rozhodnutí" }),
  ).toHaveAccessibleDescription(
    "Rozhodnutí lze zaznamenat, až obdržíte oficiální odpověď posuzovatele.",
  );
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

const PENDING = { status: "pending", ref_no: "VZOR-2027/0142" };
const openDetail = async (page: Page) => {
  await page.goto("/?tab=uzavirky&detail=101");
  await expect(page.getByTestId("closure-detail")).toBeVisible();
  return page.getByTestId("closure-detail");
};

test("applicant records the official decision with its č. j. (D-11)", async ({
  page,
  isMobile,
}) => {
  test.skip(LIVE_API, "uses the stateful API mock");
  test.skip(isMobile, "desktop dialog flow; the phone shares the same component");
  const api = server(PENDING);
  await api.install(page);
  const detail = await openDetail(page);
  await detail.getByRole("button", { name: "Zaznamenat rozhodnutí" }).click();
  const dialog = page.getByTestId("decision-dialog");
  await dialog.getByRole("button", { name: "Uložit rozhodnutí" }).click();
  await expect(dialog).toContainText("Vyberte výsledek rozhodnutí.");
  await expect(dialog).toContainText("Vyplňte datum rozhodnutí.");
  await expect(dialog).toContainText("Vyplňte č. j. rozhodnutí.");
  await dialog.getByRole("radio", { name: "Zamítnuto" }).click();
  await dialog.getByLabel("Datum rozhodnutí *").fill("2027-04-13"); // after the app's today (12. 4. 2027)
  await dialog.getByLabel("Č. j. rozhodnutí *").fill("MMOL/OD/1234/2027");
  await dialog.getByRole("button", { name: "Uložit rozhodnutí" }).click();
  await expect(dialog).toContainText("Datum rozhodnutí nemůže být v budoucnosti.");
  expect(api.decisionBodies).toEqual([]);
  await dialog.getByLabel("Datum rozhodnutí *").fill("2027-04-10");
  await dialog.getByRole("button", { name: "Uložit rozhodnutí" }).click();
  await expect(dialog).toBeHidden();
  await expect(detail).toHaveAttribute("data-status", "rejected");
  await expect(detail.getByTestId("decision-provenance")).toHaveText(
    "Zaznamenal žadatel · č. j. rozhodnutí MMOL/OD/1234/2027 · 10.\u00A04.\u00A02027",
  );
  expect(api.decisionBodies).toEqual([
    { result: "rejected", decided_on: "2027-04-10", reference: "MMOL/OD/1234/2027", comment: null },
  ]);
});

test("a decision the reviewer recorded first is shown read-only (D-11b)", async ({
  page,
  isMobile,
}) => {
  test.skip(LIVE_API, "uses the stateful API mock");
  test.skip(isMobile, "desktop dialog flow; the phone shares the same component");
  const api = server(PENDING);
  await api.install(page);
  const detail = await openDetail(page);
  await detail.getByRole("button", { name: "Zaznamenat rozhodnutí" }).click();
  // Meanwhile the reviewer approves in their own browser.
  api.decideAs("reviewer", { result: "approved", comment: "Dodržte dopravní značení." });
  const dialog = page.getByTestId("decision-dialog");
  await dialog.getByRole("radio", { name: "Schváleno" }).click();
  await dialog.getByLabel("Datum rozhodnutí *").fill("2027-04-12");
  await dialog.getByLabel("Č. j. rozhodnutí *").fill("MMOL/OD/9999/2027");
  await dialog.getByRole("button", { name: "Uložit rozhodnutí" }).click();
  await expect(dialog.getByRole("heading", { name: "Rozhodnutí již zaznamenáno" })).toBeVisible();
  await expect(dialog).toContainText(
    "Rozhodnutí už zaznamenal posuzovatel. Údaje jsou jen pro čtení.",
  );
  await expect(dialog.getByTestId("decision-provenance")).toHaveText(
    "Zaznamenal posuzovatel · Statutární město Olomouc · 12.\u00A04.\u00A02027",
  );
  await expect(dialog.getByRole("textbox")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Zavřít" }).click();
  await expect(detail).toHaveAttribute("data-status", "approved");
});

test("withdrawing asks for confirmation first", async ({ page, isMobile }) => {
  test.skip(LIVE_API, "uses the stateful API mock");
  test.skip(isMobile, "desktop dialog flow; the phone shares the same component");
  await server(PENDING).install(page);
  const detail = await openDetail(page);
  // The open closure is drawn on the map, so the legend names it.
  await expect(page.getByTestId("legend")).toContainText("Uzavírka");
  await detail.getByTestId("withdraw-closure").click();
  const confirm = page.getByRole("dialog", { name: "Stáhnout žádost?" });
  await confirm.getByRole("button", { name: "Zrušit" }).click();
  await expect(confirm).toBeHidden();
  await expect(detail).toHaveAttribute("data-status", "pending");
  await detail.getByTestId("withdraw-closure").click();
  await confirm.getByRole("button", { name: "Stáhnout žádost" }).click();
  await expect(detail).toHaveAttribute("data-status", "withdrawn");
  await expect(detail.getByTestId("withdraw-closure")).toHaveCount(0);
  await expect(detail.getByTestId("status-timeline")).toContainText("Stažena");
});

test("reviewer decides on the phone (P-10)", async ({ page, isMobile }) => {
  test.skip(LIVE_API, "uses the stateful API mock");
  test.skip(!isMobile, "phone layout");
  const api = server(PENDING);
  api.as("reviewer");
  await api.install(page);
  await page.goto("/");
  const sheet = page.getByTestId("bottom-sheet");
  // From the persistent phone chrome: profile menu → K posouzení.
  await page.getByTestId("user-menu").click();
  await page.getByRole("menuitem", { name: "K posouzení (1)" }).click();
  await sheet.getByTestId("closure-row").getByRole("button").click();
  await expect(sheet.getByRole("heading", { name: "Detail uzavírky" })).toBeVisible();
  const detail = sheet.getByTestId("closure-detail");
  await expect(detail).toContainText("Stavby Haná s.r.o.");
  await expect(detail.getByTestId("kpi-delay")).toContainText("+412");
  await detail.getByRole("button", { name: "Schváleno" }).click();
  await page
    .getByTestId("decision-dialog")
    .getByRole("button", { name: "Potvrdit – Schváleno" })
    .click();
  await expect(detail.getByTestId("decision-provenance")).toHaveText(
    "Zaznamenal posuzovatel · Statutární město Olomouc · 12.\u00A04.\u00A02027",
  );
  await sheet.getByRole("button", { name: "K posouzení (0)" }).click();
  await sheet.getByRole("button", { name: "Zpět na mapu" }).click();
  await expect(sheet.getByTestId("phone-closures-entry")).toBeVisible();
});
