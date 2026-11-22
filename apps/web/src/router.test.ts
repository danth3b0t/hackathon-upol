import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_DATE, searchSchema } from "./router";

describe("searchSchema", () => {
  it("keeps valid URL state", () => {
    expect(
      searchSchema.parse({
        tab: "podklady",
        hour: "23",
        mode: "planovane",
        date: "2027-05-10",
        view: "objizdky",
        seg: ["123#0", "-45"],
        step: "2",
        closure: "c1",
      }),
    ).toEqual({
      tab: "podklady",
      hour: 23,
      mode: "planovane",
      date: "2027-05-10",
      view: "objizdky",
      seg: ["123#0", "-45"],
      step: 2,
      closure: "c1",
      from: undefined,
      status: "vse",
    });
  });

  it("falls back on hand-edited or out-of-range values", () => {
    expect(
      searchSchema.parse({
        tab: "x",
        hour: "24",
        mode: 1,
        date: "2027-02-30",
        view: "?",
        seg: "a",
        step: 9,
      }),
    ).toEqual({
      tab: "plan",
      hour: 7,
      mode: "doprava",
      date: DEFAULT_DATE,
      view: "zmena",
      seg: [],
      step: 1,
      closure: undefined,
      from: undefined,
      status: "vse",
    });
    expect(searchSchema.parse({ hour: "-1" }).hour).toBe(7);
    expect(searchSchema.parse({ hour: "0" }).hour).toBe(0);
  });
});
