// Calendar-day helpers on ISO "YYYY-MM-DD" strings (UTC arithmetic, independent of the viewer's time zone).
import { parseIsoDate } from "./format";

const DAY_MS = 86_400_000;

const toUtc = (iso: string) => {
  const d = parseIsoDate(iso);
  return Date.UTC(d.year, d.month - 1, d.day);
};
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function addDays(iso: string, days: number): string {
  return fromUtc(toUtc(iso) + days * DAY_MS);
}

/** ISO weekday 1 = Monday … 7 = Sunday. */
export function isoWeekday(iso: string): number {
  return parseIsoDate(iso).weekday || 7;
}

/** Monday of the week containing the date. */
export function startOfWeek(iso: string): string {
  return addDays(iso, 1 - isoWeekday(iso));
}

/** Inclusive list of days from–to (empty when to < from). */
export function eachDay(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = toUtc(from), end = toUtc(to); t <= end; t += DAY_MS) out.push(fromUtc(t));
  return out;
}

export const dateToIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Local-midnight Date for date pickers (react-day-picker works with local dates). */
export function isoToDate(iso: string): Date {
  const d = parseIsoDate(iso);
  return new Date(d.year, d.month - 1, d.day);
}

function easterSunday(year: number): string {
  // Anonymous Gregorian algorithm.
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

const FIXED_HOLIDAYS = [
  "01-01",
  "05-01",
  "05-08",
  "07-05",
  "07-06",
  "09-28",
  "10-28",
  "11-17",
  "12-24",
  "12-25",
  "12-26",
];

/** Czech public holiday (state holidays and other holidays, incl. Good Friday and Easter Monday). */
export function isCzechHoliday(iso: string): boolean {
  if (FIXED_HOLIDAYS.includes(iso.slice(5))) return true;
  const easter = easterSunday(parseIsoDate(iso).year);
  return iso === addDays(easter, -2) || iso === addDays(easter, 1);
}

export type DayType = "weekday" | "saturday" | "sunday";

/** Model day type: holidays count as Sunday (DECISIONS.md). */
export function dayType(iso: string): DayType {
  if (isCzechHoliday(iso)) return "sunday";
  const wd = isoWeekday(iso);
  return wd === 7 ? "sunday" : wd === 6 ? "saturday" : "weekday";
}
