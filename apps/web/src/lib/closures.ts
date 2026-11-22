import { useMemo } from "react";
import { type Closure, type Summary, useClosures } from "./api";
import { addDays, eachDay, isoWeekday } from "./dates";
import { formatDayMonth } from "./format";

/** Short name for map/calendar lines: the street after the dash ("Oprava povrchu vozovky – Holická" → "Holická"). */
export function shortName(c: Pick<Summary, "title">): string {
  const i = c.title.lastIndexOf(" – ");
  return i >= 0 ? c.title.slice(i + 3) : c.title;
}

/** True if the closure applies on that calendar day (term and day mask). */
export function activeOn(c: Summary, iso: string): boolean {
  if (iso < c.date_from || iso > c.date_to) return false;
  return !c.days || c.days.length === 0 || c.days.includes(isoWeekday(iso));
}

/** "Po 3. 5. platí i: Holická · do 7. 5." for the selected day, or null. */
export function alsoActiveLine(prefix: string, closures: Summary[], iso: string): string | null {
  const on = closures.filter((c) => activeOn(c, iso));
  if (on.length === 0) return null;
  return `${prefix} platí i: ${on.map((c) => `${shortName(c)} · do ${formatDayMonth(c.date_to)}`).join(", ")}`;
}

/**
 * Approved closures (the ones in force in the model) around a date, and per-day marks for the calendar.
 * excludeId leaves out the closure being planned.
 */
export function useClosuresAround(date: string, excludeId?: number) {
  const from = addDays(date, -45);
  const to = addDays(date, 45);
  const q = useClosures({ from, to, status: ["approved"] });
  return useMemo(() => {
    const items: Closure[] = (q.data?.items ?? []).filter((c) => c.id !== excludeId);
    const marks = new Map<string, { names: string[] }>();
    for (const c of items) {
      for (const d of eachDay(
        c.date_from < from ? from : c.date_from,
        c.date_to > to ? to : c.date_to,
      )) {
        if (!activeOn(c, d)) continue;
        const m = marks.get(d) ?? { names: [] };
        m.names.push(shortName(c));
        marks.set(d, m);
      }
    }
    return { items, marks, isError: q.isError, isLoading: q.isLoading };
  }, [q.data, q.isError, q.isLoading, excludeId, from, to]);
}
