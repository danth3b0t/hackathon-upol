import type { Closure, ImpactDay } from "@uzavirky/api-client";
import { describe, expect, it } from "vite-plus/test";
import {
  closureDay,
  formatDays,
  matchesFilter,
  provenance,
  relativeTerm,
  shareBlock,
} from "./lifecycle";

const draft = {
  status: "draft",
  network_changed: false,
  can: { edit: true, delete: true, submit: true, withdraw: false, decide: false },
} as Closure;
const day = (status: ImpactDay["status"]) => ({ date: "2027-05-03", status }) as ImpactDay;
const org = {
  id: "mesto-olomouc",
  name: "Statutární město Olomouc",
  short: "Město",
  kind: "reviewer",
} as const;

describe("shareBlock", () => {
  it("allows sharing a draft whose current revision has a finished result", () => {
    expect(shareBlock(draft, [day("done"), day("unavailable")])).toBeNull();
  });
  it("blocks a draft that was edited after the run (days of the new revision are missing)", () => {
    expect(shareBlock(draft, [day("done"), day("missing")])).toBe("no-result");
  });
  it("blocks while computing, after a failure, and with no result at all", () => {
    expect(shareBlock(draft, [day("done"), day("running")])).toBe("computing");
    expect(shareBlock(draft, [day("done"), day("error")])).toBe("failed");
    expect(shareBlock(draft, [day("unavailable")])).toBe("no-result");
    expect(shareBlock(draft, [])).toBe("no-result");
    expect(shareBlock(draft, undefined)).toBe("no-result");
  });
  it("blocks non-drafts, foreign drafts and a changed network", () => {
    expect(shareBlock({ ...draft, status: "pending" }, [day("done")])).toBe("not-draft");
    expect(shareBlock({ ...draft, can: { ...draft.can, submit: false } }, [day("done")])).toBe(
      "not-allowed",
    );
    expect(shareBlock({ ...draft, network_changed: true }, [day("done")])).toBe("network-changed");
  });
});

describe("provenance", () => {
  it("names the reviewer organisation and the decision date", () => {
    expect(
      provenance({
        recorded_by: { role: "reviewer", org, name: "Petr Novák" },
        reference: null,
        decided_on: "2027-04-12",
      }),
    ).toBe("Zaznamenal posuzovatel · Statutární město Olomouc · 12.\u00A04.\u00A02027");
  });
  it("names the applicant with the č. j.", () => {
    expect(
      provenance({
        recorded_by: { role: "applicant", org: { ...org, kind: "applicant" }, name: null },
        reference: "MMOL/OD/1234/2027",
        decided_on: "2027-04-12",
      }),
    ).toBe("Zaznamenal žadatel · č. j. rozhodnutí MMOL/OD/1234/2027 · 12.\u00A04.\u00A02027");
  });
});

describe("formatDays", () => {
  it("labels every day, a working week, a range and a scattered set", () => {
    expect(formatDays([1, 2, 3, 4, 5, 6, 7])).toBe("denně");
    expect(formatDays([5, 1, 2, 3, 4])).toBe("Po–Pá");
    expect(formatDays([1, 3, 5])).toBe("Po, St, Pá");
    expect(formatDays([6, 7])).toBe("So, Ne");
  });
});

describe("matchesFilter", () => {
  it("counts rejected and withdrawn closures as decided, not as pending", () => {
    expect(matchesFilter({ status: "rejected" }, "decided")).toBe(true);
    expect(matchesFilter({ status: "withdrawn" }, "decided")).toBe(true);
    expect(matchesFilter({ status: "pending" }, "decided")).toBe(false);
    expect(matchesFilter({ status: "rejected" }, "approved")).toBe(false);
  });
});

describe("relativeTerm", () => {
  it("counts days, then weeks before the start, and labels running and ended terms", () => {
    expect(relativeTerm("2027-04-13", "2027-04-20", "2027-04-12")).toBe("začíná zítra");
    expect(relativeTerm("2027-04-15", "2027-04-20", "2027-04-12")).toBe("začíná za 3 dny");
    expect(relativeTerm("2027-04-25", "2027-04-30", "2027-04-12")).toBe("začíná za 13 dní");
    expect(relativeTerm("2027-05-03", "2027-05-28", "2027-04-12")).toBe("začíná za 3 týdny");
    expect(relativeTerm("2027-04-12", "2027-04-12", "2027-04-12")).toBe("probíhá");
    expect(relativeTerm("2027-04-01", "2027-04-11", "2027-04-12")).toBe("skončila");
  });
});

describe("closureDay", () => {
  const workdays = { date_from: "2027-05-08", date_to: "2027-05-21", days: [1, 2, 3, 4, 5] };
  it("keeps a date the closure applies on", () => {
    expect(closureDay(workdays, "2027-05-12")).toBe("2027-05-12");
  });
  it("moves to the first applicable day from outside the term or from a day off", () => {
    expect(closureDay(workdays, "2027-05-03")).toBe("2027-05-10"); // 8. 5. is a Saturday
    expect(closureDay(workdays, "2027-05-15")).toBe("2027-05-10");
  });
});
