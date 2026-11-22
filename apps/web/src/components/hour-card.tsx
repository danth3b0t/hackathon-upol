import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
} from "lucide-react";
import { useState } from "react";
import { Button } from "#components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "#components/ui/popover";
import { Slider } from "#components/ui/slider";
import { alsoActiveLine, useClosuresAround } from "#lib/closures";
import { formatDateWithWeekday, formatDayMonth, formatHour, formatWeekday } from "#lib/format";
import { useAppSearch, useSetSearch } from "#lib/search";
import { cn } from "#lib/utils";
import { useImpactDays } from "#lib/api";
import { DateCalendar } from "./date-calendar";
import { useResultBinding } from "../plan/result-binding";
import { DayStrip } from "./day-strip";

const TICKS = [0, 6, 12, 18, 23];

/** Date button + calendar popover (design D-01b). */
export function DatePicker({ excludeId }: { excludeId?: number }) {
  const { date } = useAppSearch();
  const set = useSetSearch();
  const [open, setOpen] = useState(false);
  const { items, marks } = useClosuresAround(date, excludeId);
  const line = alsoActiveLine(`${formatWeekday(date)} ${formatDayMonth(date)}`, items, date);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={<Button variant="secondary" className="gap-2 px-3" data-testid="date-button" />}
        aria-label={`Den: ${formatDateWithWeekday(date)}. Změnit den`}
      >
        <CalendarIcon aria-hidden />
        <span>{formatDateWithWeekday(date)}</span>
        {open ? <ChevronUpIcon aria-hidden /> : <ChevronDownIcon aria-hidden />}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        className="w-auto p-2"
        // Focus starts on the selected day, not the month navigation.
        initialFocus={() =>
          document.querySelector<HTMLElement>(
            "[data-slot=popover-content] button[data-selected-single=true]",
          )
        }
      >
        <DateCalendar
          value={date}
          marks={marks}
          onChange={(d) => {
            set({ date: d });
            setOpen(false);
          }}
        />
        <div className="flex flex-col gap-1 px-2 pt-2 pb-1 text-xs">
          <p className="flex items-center gap-1.5 text-text-2">
            <span aria-hidden className="size-[5px] rounded-full bg-foreground" />
            Den s jinou uzavírkou
          </p>
          {line && <p className="max-w-[300px]">{line}</p>}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Hour scrubber 0–23 with tick labels (design "Posuvník hodiny"); ←/→ ±1 h, Home/End. */
export function HourSlider({ label = "Hodina" }: { label?: string }) {
  const { hour } = useAppSearch();
  const set = useSetSearch();
  return (
    <div className="flex flex-col gap-1">
      <Slider
        min={0}
        max={23}
        step={1}
        largeStep={6}
        value={hour}
        onValueChange={(v) => set({ hour: Array.isArray(v) ? v[0] : v }, { replace: true })}
        getAriaValueText={(_, v) => formatHour(v)}
        thumbLabels={[label]}
        thumbTestId="hour-slider"
        className="h-7"
      />
      {/* Container query in rem: with large text only 0:00 / 12:00 / 23:00 stay, so labels never overlap. */}
      <div aria-hidden className="@container relative h-4 text-xs text-text-2-on-white">
        {TICKS.map((t) => (
          <span
            key={t}
            className={cn(
              "absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full",
              (t === 6 || t === 18) && "@max-[19rem]:hidden",
            )}
            style={{ left: `${(t / 23) * 100}%` }}
          >
            {formatHour(t)}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Floating day + hour card (desktop): variant "kalendar", or "dny-uzavirky" in the result step. */
export function HourCard({ className }: { className?: string }) {
  const { hour, step, closure, seg } = useAppSearch();
  const { stale } = useResultBinding();
  const resultStep = step === 3 && !!closure && seg.length > 0 && !stale;
  const days = useImpactDays(resultStep ? Number(closure) : undefined);
  const cls = cn(
    "flex w-[22.5rem] min-w-0 flex-col gap-2 rounded-lg bg-white p-4 shadow-float",
    className,
  );
  if (resultStep && days.data && days.data.length > 0) {
    return (
      <section aria-label="Den a hodina" className={cls}>
        <DayStrip days={days.data} closureId={Number(closure)} />
        <div className="flex items-center justify-between">
          <span className="text-xs text-text-2">Hodina</span>
          <output className="text-sm font-bold" data-testid="hour">
            {formatHour(hour)}
          </output>
        </div>
        <HourSlider />
      </section>
    );
  }
  return (
    <section aria-label="Den a hodina" className={cls}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <DatePicker />
        <output className="text-sm font-bold" aria-live="off" data-testid="hour">
          {formatHour(hour)}
        </output>
      </div>
      <HourSlider />
    </section>
  );
}

/** Compact hour stepper for the phone sheet peek (P-01). */
export function HourStepper() {
  const { hour, date } = useAppSearch();
  const set = useSetSearch();
  return (
    <div className="flex h-11 w-full items-center justify-between rounded-lg border border-border-strong">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Předchozí hodina"
        disabled={hour === 0}
        onClick={() => set({ hour: hour - 1 }, { replace: true })}
      >
        <ChevronLeftIcon aria-hidden />
      </Button>
      <p className="flex flex-col items-center leading-tight" aria-live="polite">
        <span className="text-xs text-text-2">{formatDateWithWeekday(date)}</span>
        <span className="text-sm font-bold">{formatHour(hour)}</span>
      </p>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Další hodina"
        disabled={hour === 23}
        onClick={() => set({ hour: hour + 1 }, { replace: true })}
      >
        <ChevronRightIcon aria-hidden />
      </Button>
    </div>
  );
}
