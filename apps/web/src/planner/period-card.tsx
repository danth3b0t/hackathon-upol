import { activeOn } from "#lib/closures";
import { addDays } from "#lib/dates";
import { formatDate, formatMonth, formatMonthYear, formatWeekRange, plural } from "#lib/format";
import { useAppSearch, useSetSearch } from "#lib/search";
import { cn } from "#lib/utils";
import { usePeriod } from "./period";
import { usePlannerClosures } from "./planner-list";

/** "Časový rozsah" (design D-04, variant A): number of closures active per week over the 3-month period. */
export function PeriodCard({ className }: { className?: string }) {
  const { start, end, weeks } = usePeriod();
  const { status } = useAppSearch();
  const set = useSetSearch();
  const q = usePlannerClosures();
  const items = (q.data?.items ?? []).filter((c) => status === "vse" || c.status === status);
  const counts = weeks.map(
    (w) =>
      items.filter((c) => [0, 1, 2, 3, 4, 5, 6].some((i) => activeOn(c, addDays(w, i)))).length,
  );
  const max = Math.max(1, ...counts);
  return (
    <section
      aria-label="Zobrazené období"
      className={cn(
        // Never under the 380 px panel (1024 px screens); the header wraps at 200 % text.
        "flex w-[640px] max-w-[calc(100vw-444px)] flex-col gap-2 rounded-lg bg-white p-4 shadow-float",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-xs text-text-2-on-white">Zobrazené období</span>
          <span className="text-sm font-bold">
            {formatDate(start)} – {formatDate(end)}
          </span>
        </p>
        <div className="flex flex-wrap">
          <button
            type="button"
            className="h-11 px-2 text-xs text-link hover:underline"
            onClick={() => set({ from: addDays(start, -91) })}
          >
            Předchozí 3 měsíce
          </button>
          <button
            type="button"
            className="h-11 px-2 text-xs text-link hover:underline"
            onClick={() => set({ from: addDays(start, 91) })}
          >
            Další 3 měsíce
          </button>
        </div>
      </div>
      <ol
        className="flex h-[calc(2rem+32px)] items-end gap-1"
        aria-label="Počet uzavírek po týdnech"
      >
        {weeks.map((w, i) => (
          <li key={w} className="flex flex-1 flex-col items-center justify-end gap-0.5">
            <span className="text-[11px] font-bold">{counts[i] || ""}</span>
            <span
              aria-hidden
              className="w-full rounded-sm"
              style={{
                height: `${(counts[i]! / max) * 40}px`,
                background: "repeating-linear-gradient(135deg,#1a1a1a 0 2px,#fff 2px 4px)",
                outline: counts[i] ? "1px solid #1a1a1a" : undefined,
              }}
            />
            <span className="sr-only">
              Týden {formatWeekRange(w, addDays(w, 6))}:{" "}
              {plural(counts[i]!, ["uzavírka", "uzavírky", "uzavírek"])}
            </span>
          </li>
        ))}
      </ol>
      <div aria-hidden className="flex text-xs text-text-2-on-white">
        {weeks.map((w, i) => {
          const first = i === 0 || w.slice(5, 7) !== weeks[i - 1]!.slice(5, 7);
          return (
            <span key={w} className="flex-1 overflow-visible whitespace-nowrap">
              {first ? (i === 0 ? formatMonthYear(w) : formatMonth(w)) : ""}
            </span>
          );
        })}
      </div>
    </section>
  );
}
