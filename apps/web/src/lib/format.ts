// Czech formatting helpers (cs-CZ). Dates are ISO "YYYY-MM-DD" strings, interpreted as calendar days (no time zone).

const NBSP = "\u00A0";
const MINUS = "\u2212";
const WEEKDAYS = ["Ne", "Po", "Út", "St", "Čt", "Pá", "So"] as const;
const MONTHS = [
  "leden",
  "únor",
  "březen",
  "duben",
  "květen",
  "červen",
  "červenec",
  "srpen",
  "září",
  "říjen",
  "listopad",
  "prosinec",
] as const;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

interface Day {
  year: number;
  month: number; // 1–12
  day: number;
  weekday: number; // 0 = Sunday
}

export function parseIsoDate(iso: string): Day {
  const m = ISO_DATE.exec(iso);
  if (!m) throw new RangeError(`Neplatné datum: ${iso}`);
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day)
    throw new RangeError(`Neplatné datum: ${iso}`);
  return { year, month, day, weekday: d.getUTCDay() };
}

/** "Po" */
export function formatWeekday(iso: string): string {
  return WEEKDAYS[parseIsoDate(iso).weekday];
}

/** "3. 5." */
export function formatDayMonth(iso: string): string {
  const d = parseIsoDate(iso);
  return `${d.day}.${NBSP}${d.month}.`;
}

/** "3. 5. 2027" */
export function formatDate(iso: string): string {
  return `${formatDayMonth(iso)}${NBSP}${parseIsoDate(iso).year}`;
}

/** "Po 3. 5. 2027" */
export function formatDateWithWeekday(iso: string): string {
  return `${formatWeekday(iso)} ${formatDate(iso)}`;
}

/** "3. 5. – 28. 5. 2027"; across years "28. 12. 2026 – 3. 1. 2027"; withYear=false → "3. 5. – 28. 5." */
export function formatDateRange(from: string, to: string, withYear = true): string {
  const a = parseIsoDate(from);
  const b = parseIsoDate(to);
  if (!withYear) return `${formatDayMonth(from)} – ${formatDayMonth(to)}`;
  if (a.year !== b.year) return `${formatDate(from)} – ${formatDate(to)}`;
  return `${formatDayMonth(from)} – ${formatDate(to)}`;
}

/** Week strip heading: "3. – 9. 5. 2027", "28. 6. – 4. 7. 2027". */
export function formatWeekRange(from: string, to: string): string {
  const a = parseIsoDate(from);
  const b = parseIsoDate(to);
  if (a.year === b.year && a.month === b.month) return `${a.day}. – ${formatDate(to)}`;
  return formatDateRange(from, to);
}

/** "květen 2027" */
export function formatMonthYear(iso: string): string {
  const d = parseIsoDate(iso);
  return `${MONTHS[d.month - 1]} ${d.year}`;
}

/** "květen" */
export function formatMonth(iso: string): string {
  return MONTHS[parseIsoDate(iso).month - 1];
}

function checkHour(hour: number, max: number): void {
  if (!Number.isInteger(hour) || hour < 0 || hour > max)
    throw new RangeError(`Neplatná hodina: ${hour}`);
}

/** 7 → "7:00" (0–24) */
export function formatHour(hour: number): string {
  checkHour(hour, 24);
  return `${hour}:00`;
}

/** [7, 18] → "7:00–18:00"; [0, 24] → "nepřetržitě" */
export function formatWindow(fromHour: number, toHour: number): string {
  checkHour(fromHour, 23);
  checkHour(toHour, 24);
  if (fromHour >= toHour) throw new RangeError(`Neplatné okno: ${fromHour}–${toHour}`);
  if (fromHour === 0 && toHour === 24) return "nepřetržitě";
  return `${formatHour(fromHour)}–${formatHour(toHour)}`;
}

const numberFormats = new Map<number, Intl.NumberFormat>();
function numberFormat(fractionDigits: number): Intl.NumberFormat {
  let f = numberFormats.get(fractionDigits);
  if (!f) {
    f = new Intl.NumberFormat("cs-CZ", {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    });
    numberFormats.set(fractionDigits, f);
  }
  return f;
}

/** 1234.5 → "1 234,5" (NBSP grouping), negatives with a true minus "−". */
export function formatNumber(value: number, fractionDigits = 0): string {
  if (!Number.isFinite(value)) throw new RangeError(`Neplatné číslo: ${value}`);
  const s = numberFormat(fractionDigits)
    .format(Math.abs(value))
    .replace(/[\u202F ]/g, NBSP);
  const rounded = Number(Math.abs(value).toFixed(fractionDigits));
  return value < 0 && rounded !== 0 ? `${MINUS}${s}` : s;
}

/** 412 → "+412", −45 → "−45", 0 → "0" */
export function formatSigned(value: number, fractionDigits = 0): string {
  const s = formatNumber(value, fractionDigits);
  const rounded = Number(Math.abs(value).toFixed(fractionDigits));
  return value > 0 && rounded !== 0 ? `+${s}` : s;
}

/** Joins a formatted number and a unit with a non-breaking space: "640 voz/h". */
export function withUnit(formatted: string, unit: string): string {
  return `${formatted}${NBSP}${unit}`;
}

/** Elapsed seconds → "0:24", "12:05", "1:02:03". */
export function formatElapsed(totalSeconds: number): string {
  const t = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = String(t % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** Czech plural: plural(2, ["úsek", "úseky", "úseků"]) → "2 úseky". */
export function plural(
  n: number,
  forms: readonly [one: string, few: string, many: string],
): string {
  const form = n === 1 ? forms[0] : n >= 2 && n <= 4 ? forms[1] : forms[2];
  return `${formatNumber(n)} ${form}`;
}

const sortCollator = new Intl.Collator("cs");
/** Czech sort order for street names ("ch" after "h"). */
export const compareCs = sortCollator.compare;

/** Lowercase, diacritics-insensitive key for search matching. */
export function searchKey(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("cs");
}
