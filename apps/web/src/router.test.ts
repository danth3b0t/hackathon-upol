import { describe, expect, it } from "vite-plus/test";
import { searchSchema } from "./router";

describe("searchSchema", () => {
  it("keeps valid URL state", () => {
    expect(searchSchema.parse({ tab: "podklady", hour: "23", mode: "planovane" })).toEqual({
      tab: "podklady",
      hour: 23,
      mode: "planovane",
    });
  });

  it("falls back on hand-edited or out-of-range values", () => {
    expect(searchSchema.parse({ tab: "x", hour: "24", mode: 1 })).toEqual({
      tab: "plan",
      hour: 7,
      mode: "doprava",
    });
    expect(searchSchema.parse({ hour: "-1" }).hour).toBe(7);
    expect(searchSchema.parse({ hour: "0" }).hour).toBe(0);
  });
});
