import { describe, expect, it } from "vite-plus/test";
import type { ClosureSummary } from "./api";
import { activeOn, alsoActiveLine, shortName } from "./closures";

const holicka: ClosureSummary = {
  id: "a",
  title: "Oprava povrchu vozovky – Holická",
  status: "approved",
  date_from: "2027-04-19",
  date_to: "2027-05-07",
};

describe("closures", () => {
  it("takes the street after the dash as the short name", () => {
    expect(shortName(holicka)).toBe("Holická");
    expect(shortName({ title: "Bez pomlčky" })).toBe("Bez pomlčky");
  });
  it("respects the term boundaries and the day mask", () => {
    expect(activeOn(holicka, "2027-04-19")).toBe(true);
    expect(activeOn(holicka, "2027-05-07")).toBe(true);
    expect(activeOn(holicka, "2027-05-08")).toBe(false);
    const weekdays = { ...holicka, days: [1, 2, 3, 4, 5] };
    expect(activeOn(weekdays, "2027-05-01")).toBe(false); // Saturday
    expect(activeOn(weekdays, "2027-05-03")).toBe(true);
  });
  it("builds the line under the calendar", () => {
    expect(alsoActiveLine("Po 3. 5.", [holicka], "2027-05-03")).toBe(
      "Po 3. 5. platí i: Holická · do 7.\u00A05.",
    );
    expect(alsoActiveLine("Po 10. 5.", [holicka], "2027-05-10")).toBeNull();
  });
});
