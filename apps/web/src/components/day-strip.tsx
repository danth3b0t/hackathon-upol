import type { ImpactDay } from "@uzavirky/api-client";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "#components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "#components/ui/toggle-group";
import { useClosure } from "#lib/api";
import { alsoActiveLine, useClosuresAround } from "#lib/closures";
import { addDays, eachDay, startOfWeek } from "#lib/dates";
import { formatDayMonth, formatWeekRange, formatWeekday, plural } from "#lib/format";
import { parseIsoDate } from "#lib/format";
import { useAppSearch, useSetSearch } from "#lib/search";
import { cn } from "#lib/utils";

const STATE: Record<string, string> = { done: "ready", running: "running", queued: "running" };

/** Week strip of the closure's days (design "Dny uzavírky"): days outside the term are struck through. */
export function DayStrip({ days, closureId }: { days: ImpactDay[]; closureId: number }) {
  const { date } = useAppSearch();
  const set = useSetSearch();
  const byDate = new Map(days.map((d) => [d.date, d]));
  const first = days[0]?.date;
  const last = days.at(-1)?.date;
  const monday = startOfWeek(byDate.has(date) ? date : (first ?? date));
  const week = eachDay(monday, addDays(monday, 6));
  const { items, marks } = useClosuresAround(date, closureId);
  const term = useClosure(closureId).data;
  const line = alsoActiveLine(`${formatWeekday(date)} ${formatDayMonth(date)}`, items, date);
  const go = (delta: number) => {
    const target = eachDay(addDays(monday, delta), addDays(monday, delta + 6)).find((d) =>
      byDate.has(d),
    );
    if (target) set({ date: target });
  };
  return (
    <div className="flex flex-col gap-1" data-testid="impact-day-strip">
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Předchozí týden"
          disabled={!first || monday <= first}
          onClick={() => go(-7)}
        >
          <ChevronLeftIcon aria-hidden />
        </Button>
        <p className="text-sm font-bold">{formatWeekRange(week[0]!, week[6]!)}</p>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Další týden"
          disabled={!last || addDays(monday, 6) >= last}
          onClick={() => go(7)}
        >
          <ChevronRightIcon aria-hidden />
        </Button>
      </div>
      <ToggleGroup
        aria-label="Dny uzavírky"
        value={[date]}
        onValueChange={(v) => v[0] && set({ date: v[0] })}
        spacing={0}
        className="w-full justify-between"
      >
        {week.map((d) => {
          const day = byDate.get(d);
          const others = marks.get(d)?.names.length ?? 0;
          // Visible "Po 3." + hidden rest, so the accessible name starts with the visible text.
          // An unticked weekday inside the term is not "outside the term".
          const inTerm = term ? d >= term.date_from && d <= term.date_to : false;
          const extra =
            ` ${parseIsoDate(d).month}.` +
            (day ? "" : inTerm ? " · mimo dny uzavírky" : " · mimo termín") +
            (day?.status === "unavailable" ? " · bez podkladů modelu" : "") +
            (others
              ? ` · ${plural(others, ["jiná uzavírka", "jiné uzavírky", "jiných uzavírek"])}`
              : "");
          return (
            <ToggleGroupItem
              key={d}
              value={d}
              disabled={!day}
              data-testid="impact-day"
              data-date={d}
              data-state={day ? (STATE[day.status] ?? "missing") : "outside"}
              className={cn(
                "h-[60px] w-11 min-w-11 flex-col gap-0.5 rounded-lg! border border-border-strong bg-white px-0",
                "data-[pressed]:border-black data-[pressed]:bg-black data-[pressed]:text-white",
                !day && "border-divider bg-surface-subtle text-text-2 line-through opacity-100!",
              )}
            >
              <span className="text-xs font-normal">{formatWeekday(d)}</span>{" "}
              <span className="text-sm font-bold">
                {parseIsoDate(d).day}.<span className="sr-only">{extra}</span>
              </span>
              <span
                aria-hidden
                className={cn("size-[5px] rounded-full bg-current", !others && "invisible")}
              />
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
      {line && <p className="text-xs text-text-2">{line}</p>}
    </div>
  );
}
