import { describe, expect, it } from "vite-plus/test";
import {
  compareCs,
  formatDate,
  formatDateRange,
  formatDateWithWeekday,
  formatElapsed,
  formatMonthYear,
  formatNumber,
  formatSigned,
  formatWeekRange,
  formatWindow,
  parseIsoDate,
  plural,
  searchKey,
  withUnit,
} from "./format";

const n = (s: string) => s.replaceAll(" ", "\u00A0"); // expected strings written with plain spaces where NBSP belongs

describe("dates", () => {
  it("formats a day with a capitalised weekday", () => {
    expect(formatDateWithWeekday("2027-05-03")).toBe("Po " + n("3. 5. 2027"));
    expect(formatDateWithWeekday("2027-05-09")).toBe("Ne " + n("9. 5. 2027"));
  });
  it("formats ranges with the year once and across years", () => {
    expect(formatDateRange("2027-05-03", "2027-05-28")).toBe(`${n("3. 5.")} – ${n("28. 5. 2027")}`);
    expect(formatDateRange("2027-05-03", "2027-05-28", false)).toBe(
      `${n("3. 5.")} – ${n("28. 5.")}`,
    );
    expect(formatDateRange("2026-12-28", "2027-01-03")).toBe(
      `${n("28. 12. 2026")} – ${n("3. 1. 2027")}`,
    );
  });
  it("formats week ranges inside and across months", () => {
    expect(formatWeekRange("2027-05-03", "2027-05-09")).toBe(`3. – ${n("9. 5. 2027")}`);
    expect(formatWeekRange("2027-06-28", "2027-07-04")).toBe(`${n("28. 6.")} – ${n("4. 7. 2027")}`);
  });
  it("names months in the nominative", () => {
    expect(formatMonthYear("2027-05-01")).toBe("květen 2027");
  });
  it("rejects invalid dates", () => {
    expect(() => parseIsoDate("2027-02-30")).toThrow(RangeError);
    expect(() => formatDate("3. 5. 2027")).toThrow(RangeError);
  });
});

describe("hours", () => {
  it("formats a daily window with an en dash", () => {
    expect(formatWindow(7, 18)).toBe("7:00–18:00");
    expect(formatWindow(0, 4)).toBe("0:00–4:00");
  });
  it("names the full day", () => {
    expect(formatWindow(0, 24)).toBe("nepřetržitě");
  });
  it("rejects empty or out-of-range windows", () => {
    expect(() => formatWindow(18, 7)).toThrow(RangeError);
    expect(() => formatWindow(7, 7)).toThrow(RangeError);
    expect(() => formatWindow(24, 24)).toThrow(RangeError);
    expect(() => formatWindow(7.5, 18)).toThrow(RangeError);
  });
});

describe("numbers", () => {
  it("groups thousands with NBSP and uses a decimal comma", () => {
    expect(formatNumber(1020)).toBe(n("1 020"));
    expect(formatNumber(1234.5, 1)).toBe(n("1 234,5"));
    expect(formatNumber(0.8, 1)).toBe("0,8");
  });
  it("uses a true minus and an explicit plus", () => {
    expect(formatSigned(412)).toBe("+412");
    expect(formatSigned(-45)).toBe("\u221245");
    expect(formatSigned(0)).toBe("0");
    expect(formatSigned(-0.04, 1)).toBe("0,0");
  });
  it("joins units with NBSP", () => {
    expect(withUnit(formatSigned(412), "voz·h")).toBe("+412\u00A0voz·h");
  });
  it("rejects non-finite values", () => {
    expect(() => formatNumber(Number.NaN)).toThrow(RangeError);
  });
});

describe("misc", () => {
  it("formats elapsed time as m:ss", () => {
    expect(formatElapsed(24)).toBe("0:24");
    expect(formatElapsed(605)).toBe("10:05");
    expect(formatElapsed(3723)).toBe("1:02:03");
    expect(formatElapsed(-3)).toBe("0:00");
  });
  it("picks Czech plural forms", () => {
    const f = ["úsek", "úseky", "úseků"] as const;
    expect([0, 1, 2, 4, 5, 22].map((k) => plural(k, f))).toEqual([
      "0 úseků",
      "1 úsek",
      "2 úseky",
      "4 úseky",
      "5 úseků",
      "22 úseků",
    ]);
  });
  it("sorts ch after h and searches without diacritics", () => {
    expect(["Chválkovická", "Hodolanská", "Ivana"].sort(compareCs)).toEqual([
      "Hodolanská",
      "Chválkovická",
      "Ivana",
    ]);
    expect(searchKey("Křižkovského")).toBe("krizkovskeho");
  });
});
