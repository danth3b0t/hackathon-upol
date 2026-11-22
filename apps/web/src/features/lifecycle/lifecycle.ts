// Pure rules of the applicant → reviewer lifecycle UI (D-07 … D-12). The server enforces the same rules; these only
// decide what the UI offers and how it is labelled.
import type { Closure, DecisionOut, ImpactDay } from "@uzavirky/api-client";
import { addDays, eachDay, isoWeekday } from "#lib/dates";
import { formatDate, plural } from "#lib/format";

const WEEKDAYS = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"] as const;

/** ISO weekdays (1 = Po … 7 = Ne) → "denně", "Po–Pá", "Po, St, Pá". */
export function formatDays(days: readonly number[]): string {
  const d = [...new Set(days)].filter((x) => x >= 1 && x <= 7).sort((a, b) => a - b);
  if (d.length === 0 || d.length === 7) return "denně";
  const contiguous = d.length >= 3 && d.at(-1)! - d[0]! === d.length - 1;
  if (contiguous) return `${WEEKDAYS[d[0]! - 1]}–${WEEKDAYS[d.at(-1)! - 1]}`;
  return d.map((x) => WEEKDAYS[x - 1]).join(", ");
}

export type ShareBlock =
  | "not-draft"
  | "not-allowed"
  | "network-changed"
  | "no-result"
  | "computing"
  | "failed";

/**
 * Why "Uložit a sdílet s posuzovatelem" is not available, or null when it is. The day list comes from
 * GET …/impact/days, which describes the closure's current revision: an edit after the run makes its days "missing".
 */
export function shareBlock(c: Closure, days: readonly ImpactDay[] | undefined): ShareBlock | null {
  if (c.status !== "draft") return "not-draft";
  if (!c.can.submit) return "not-allowed";
  if (c.network_changed) return "network-changed";
  if (!days || days.length === 0) return "no-result";
  if (days.some((d) => d.status === "queued" || d.status === "running")) return "computing";
  if (days.some((d) => d.status === "error")) return "failed";
  if (days.some((d) => d.status === "missing" || d.status === "cancelled")) return "no-result";
  // Days without a base model ("unavailable") don't block, but at least one day must have a result.
  if (!days.some((d) => d.status === "done")) return "no-result";
  return null;
}

export const SHARE_BLOCK_TEXT: Record<Exclude<ShareBlock, "not-draft">, string> = {
  "not-allowed": "Sdílet může jen žadatel, který návrh založil.",
  "network-changed": "Mapa se mezitím změnila. Vyberte úseky znovu.",
  "no-result": "Sdílet lze až po spočítání dopadu aktuální verze návrhu.",
  computing: "Sdílet lze, až výpočet dopadu skončí.",
  failed: "Výpočet dopadu pro některý den selhal. Spočítejte dopad znovu.",
};

/** Provenance line of a recorded decision (D-11 preview, D-11b, D-12). */
export function provenance(
  d: Pick<DecisionOut, "recorded_by" | "reference" | "decided_on">,
): string {
  const date = formatDate(d.decided_on);
  if (d.recorded_by.role === "reviewer")
    return `Zaznamenal posuzovatel · ${d.recorded_by.org.name} · ${date}`;
  return d.reference
    ? `Zaznamenal žadatel · č. j. rozhodnutí ${d.reference} · ${date}`
    : `Zaznamenal žadatel · ${date}`;
}

export type Role = "applicant" | "reviewer";
export type ListFilter = "all" | "draft" | "pending" | "decided" | "approved";

export const FILTERS: Record<Role, { value: ListFilter; label: string }[]> = {
  applicant: [
    { value: "all", label: "Vše" },
    { value: "draft", label: "Rozpracované" },
    { value: "pending", label: "Čeká na posouzení" },
    { value: "decided", label: "Rozhodnuté" },
  ],
  reviewer: [
    { value: "pending", label: "K posouzení" },
    { value: "approved", label: "Schválené" },
    { value: "all", label: "Vše" },
  ],
};

const DECIDED = new Set(["approved", "rejected", "withdrawn"]);

export function matchesFilter(c: Pick<Closure, "status">, f: ListFilter): boolean {
  if (f === "all") return true;
  if (f === "decided") return DECIDED.has(c.status);
  return c.status === f;
}

const EVENT_LABEL: Record<string, string> = {
  created: "Rozpracováno",
  submitted: "Čeká na posouzení",
  withdrawn: "Stažena",
};

/** Label of a history step ("Průběh stavu"); a decision step takes the decision's result. */
export function eventLabel(kind: string, decision: DecisionOut | null): string {
  if (kind === "decided")
    return decision?.result === "rejected" ? "Zamítnuto" : decision ? "Schváleno" : "Rozhodnuto";
  return EVENT_LABEL[kind] ?? kind;
}

/** Calendar day of an API timestamp ("2027-04-12T10:00:00+02:00" → "2027-04-12") in the server's offset. */
export const dayOf = (timestamp: string) => timestamp.slice(0, 10);

/** "začíná za 3 týdny", "začíná zítra", "probíhá", "skončila" against the app's today (D-12 term row). */
export function relativeTerm(from: string, to: string, today: string): string {
  if (today > to) return "skončila";
  if (today >= from) return "probíhá";
  const days = eachDay(today, from).length - 1;
  if (days === 1) return "začíná zítra";
  if (days < 14) return `začíná za ${plural(days, ["den", "dny", "dní"])}`;
  return `začíná za ${plural(Math.round(days / 7), ["týden", "týdny", "týdnů"])}`;
}

/** The date to show for a closure: the current one if the closure applies that day, else its first day. */
export function closureDay(
  c: Pick<Closure, "date_from" | "date_to" | "days">,
  current: string,
): string {
  const applies = (d: string) => !c.days.length || c.days.includes(isoWeekday(d));
  if (current >= c.date_from && current <= c.date_to && applies(current)) return current;
  for (let d = c.date_from; d <= c.date_to; d = addDays(d, 1)) if (applies(d)) return d;
  return c.date_from;
}
