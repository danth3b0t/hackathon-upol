import type { ComponentProps } from "react";
import { cs } from "react-day-picker/locale";
import { Calendar, CalendarDayButton } from "#components/ui/calendar";
import { dateToIso, isoToDate } from "#lib/dates";
import { formatDayMonth, formatMonthYear, formatWeekday, plural } from "#lib/format";
import { cn } from "#lib/utils";

export interface DayMark {
  /** Names of other closures active that day ("Holická"). */
  names: string[];
}

const WEEKDAY_NAMES = ["Ne", "Po", "Út", "St", "Čt", "Pá", "So"];

/**
 * Single-day calendar (design "Kalendář"): Czech, Monday first, 44 px days, a dot under days on which another
 * closure applies (the count only in the accessible name).
 */
export function DateCalendar({
  value,
  onChange,
  marks,
  className,
}: {
  value: string;
  onChange: (iso: string) => void;
  marks: ReadonlyMap<string, DayMark>;
  className?: string;
}) {
  const marked = [...marks.keys()].map(isoToDate);
  return (
    <Calendar
      mode="single"
      required
      locale={cs}
      weekStartsOn={1}
      selected={isoToDate(value)}
      defaultMonth={isoToDate(value)}
      onSelect={(d) => d && onChange(dateToIso(d))}
      autoFocus
      modifiers={{ jina: marked }}
      formatters={{
        formatCaption: (d) => formatMonthYear(dateToIso(d)),
        formatWeekdayName: (d) => WEEKDAY_NAMES[d.getDay()],
      }}
      labels={{
        labelDayButton: (d, mods) => {
          const count = marks.get(dateToIso(d))?.names.length ?? 0;
          const base = `${formatWeekday(dateToIso(d))} ${formatDayMonth(dateToIso(d))}`;
          const extra = count
            ? ` · ${plural(count, ["jiná uzavírka", "jiné uzavírky", "jiných uzavírek"])} v tento den`
            : "";
          return base + extra + (mods.selected ? " · vybráno" : "");
        },
        labelPrevious: () => "Předchozí měsíc",
        labelNext: () => "Další měsíc",
      }}
      components={{ DayButton: MarkedDayButton }}
      className={cn("p-0", className)}
      classNames={{
        weekday: "w-11 text-xs font-normal text-text-2",
        caption_label: "text-sm font-bold",
      }}
    />
  );
}

function MarkedDayButton({
  modifiers,
  children,
  className,
  ...props
}: ComponentProps<typeof CalendarDayButton>) {
  return (
    <CalendarDayButton
      modifiers={modifiers}
      className={cn(
        "rounded-lg text-sm data-[selected-single=true]:bg-black data-[selected-single=true]:font-bold data-[selected-single=true]:text-white",
        modifiers.outside && "text-text-2",
        className,
      )}
      {...props}
    >
      <span className="!text-sm !opacity-100">{children}</span>
      <span
        aria-hidden
        className={cn("size-[5px] rounded-full bg-current", !modifiers.jina && "invisible")}
      />
    </CalendarDayButton>
  );
}
