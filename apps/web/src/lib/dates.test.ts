import { describe, expect, it } from "vite-plus/test";
import { addDays, dayType, eachDay, isCzechHoliday, isoWeekday, startOfWeek } from "./dates";

describe("dates", () => {
  it("does day arithmetic across month and year ends", () => {
    expect(addDays("2027-05-31", 1)).toBe("2027-06-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(eachDay("2027-05-30", "2027-06-02")).toEqual([
      "2027-05-30",
      "2027-05-31",
      "2027-06-01",
      "2027-06-02",
    ]);
    expect(eachDay("2027-05-02", "2027-05-01")).toEqual([]);
  });
  it("uses Monday-based weeks", () => {
    expect(isoWeekday("2027-05-03")).toBe(1);
    expect(isoWeekday("2027-05-09")).toBe(7);
    expect(startOfWeek("2027-05-09")).toBe("2027-05-03");
    expect(startOfWeek("2027-05-03")).toBe("2027-05-03");
  });
  it("knows Czech holidays including Easter", () => {
    // Easter Sunday 2027 is 28 March → Good Friday 26. 3., Easter Monday 29. 3.
    expect(isCzechHoliday("2027-03-26")).toBe(true);
    expect(isCzechHoliday("2027-03-29")).toBe(true);
    expect(isCzechHoliday("2027-03-30")).toBe(false);
    expect(isCzechHoliday("2027-05-08")).toBe(true);
  });
  it("maps dates to model day types, holidays as Sunday", () => {
    expect(dayType("2027-05-03")).toBe("weekday");
    expect(dayType("2027-05-08")).toBe("sunday"); // Saturday but a holiday
    expect(dayType("2027-05-15")).toBe("saturday");
    expect(dayType("2027-05-16")).toBe("sunday");
  });
});
