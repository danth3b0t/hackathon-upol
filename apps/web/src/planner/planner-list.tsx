import {
  CalendarIcon,
  CalendarSearchIcon,
  CheckIcon,
  CircleAlertIcon,
  RotateCwIcon,
} from "lucide-react";
import { useMemo } from "react";
import { Button } from "#components/ui/button";
import { Skeleton } from "#components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "#components/ui/toggle-group";
import { StatusBadge, type Status } from "#components/status-badge";
import { type Closure, useClosures } from "#lib/api";
import { addDays, startOfWeek } from "#lib/dates";
import { formatDate, formatDateRange, formatWeekRange, plural } from "#lib/format";
import { useAppSearch, useSetSearch } from "#lib/search";
import { usePeriod } from "./period";

const UZAVIRKA = ["uzavírka", "uzavírky", "uzavírek"] as const;

export function usePlannerClosures() {
  const { start, end } = usePeriod();
  return useClosures({ from: start, to: end, status: ["pending", "approved"] });
}

/** Planned closures in the period (design D-04) with its empty / loading / error states (D-20a/b/e). */
export function PlannerList() {
  const { status } = useAppSearch();
  const set = useSetSearch();
  const { start, end } = usePeriod();
  const q = usePlannerClosures();
  const items = q.data?.items ?? [];
  const counts = {
    vse: items.length,
    pending: items.filter((c) => c.status === "pending").length,
    approved: items.filter((c) => c.status === "approved").length,
  };
  const shown = status === "vse" ? items : items.filter((c) => c.status === status);
  const byWeek = useMemo(() => {
    const m = new Map<string, Closure[]>();
    for (const c of [...shown].sort((a, b) => a.date_from.localeCompare(b.date_from))) {
      const w = startOfWeek(c.date_from < start ? start : c.date_from);
      m.set(w, [...(m.get(w) ?? []), c]);
    }
    return [...m.entries()];
  }, [shown, start]);

  return (
    <>
      <Button
        variant="tertiary"
        className="h-auto min-h-11 self-start text-left whitespace-normal"
        onClick={() => set({ mode: "doprava" })}
      >
        <CalendarIcon aria-hidden />
        Provoz v konkrétní den
      </Button>
      <div className="flex flex-col gap-1">
        <h2 className="text-sm font-bold">Uzavírky v období</h2>
        <p className="text-xs text-text-2">
          {formatDate(start)} – {formatDate(end)}
          {q.data && ` · ${plural(items.length, UZAVIRKA)}`}
        </p>
      </div>
      <ToggleGroup
        aria-label="Filtr stavu"
        data-testid="closure-filter"
        value={[status]}
        onValueChange={(v) => v[0] && set({ status: v[0] as typeof status })}
        className="flex-wrap"
      >
        {(
          [
            ["vse", "Vše"],
            ["pending", "Čeká na posouzení"],
            ["approved", "Schváleno"],
          ] as const
        ).map(([v, l]) => (
          <ToggleGroupItem
            key={v}
            value={v}
            className="h-11 gap-1.5 rounded-full! border border-border-strong bg-white px-3 text-xs data-[pressed]:border-foreground data-[pressed]:bg-foreground data-[pressed]:font-bold data-[pressed]:text-white"
          >
            {status === v && <CheckIcon aria-hidden />}
            {l}
            {q.data && ` · ${counts[v]}`}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      {q.isLoading ? (
        <div
          data-testid="loading-state"
          role="status"
          aria-label="Načítání seznamu uzavírek"
          className="flex flex-col gap-2"
        >
          <Skeleton className="h-3 w-28" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-2 rounded-lg border border-divider p-3">
              <Skeleton className="h-3.5 w-56" />
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-5 w-24" />
            </div>
          ))}
        </div>
      ) : q.isError ? (
        <div
          data-testid="error-state"
          data-kind="list"
          className="flex flex-col items-center gap-3 rounded-lg bg-surface-subtle px-4 py-8 text-center"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-status-rejected-bg">
            <CircleAlertIcon aria-hidden className="text-status-rejected" />
          </span>
          <p className="text-sm font-bold">Seznam uzavírek se nepodařilo načíst</p>
          <p className="text-xs text-text-2">
            Došlo k chybě při spojení se serverem. Vaše návrhy jsou uložené, nic se neztratilo.
          </p>
          <Button onClick={() => q.refetch()}>
            <RotateCwIcon aria-hidden />
            Zkusit znovu
          </Button>
          <p className="text-xs text-text-2">
            Pokud chyba trvá, kontaktujte odbor dopravy Magistrátu města Olomouce.
          </p>
        </div>
      ) : shown.length === 0 ? (
        <div
          data-testid="empty-state"
          className="flex flex-col items-center gap-2 rounded-lg bg-surface-subtle px-6 py-8 text-center"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-white">
            <CalendarSearchIcon aria-hidden />
          </span>
          <p className="text-sm font-bold">Zatím žádné uzavírky v tomto období</p>
          <p className="text-xs text-text-2">
            {status === "vse"
              ? "V tomto období nejsou žádné uzavírky ve stavu Čeká na posouzení ani Schváleno. Zkuste rozšířit období."
              : "Zkuste rozšířit období nebo zrušit filtr stavu."}
          </p>
          <Button variant="tertiary" onClick={() => set({ from: addDays(start, 91) })}>
            Změnit období
          </Button>
        </div>
      ) : (
        <div data-testid="closure-list" className="flex flex-col gap-2">
          {byWeek.map(([week, cs]) => (
            <section key={week} aria-label={`Týden ${formatWeekRange(week, addDays(week, 6))}`}>
              <h3 className="text-xs text-text-2">
                Týden {formatWeekRange(week, addDays(week, 6))}
              </h3>
              <ul>
                {cs.map((c) => (
                  <li
                    key={c.id}
                    data-testid="closure-row"
                    data-closure-id={c.id}
                    data-status={c.status}
                    className="flex items-start gap-3 border-b border-divider pt-2 pb-2.5"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-sm font-bold">{c.title}</span>
                      <span className="text-xs text-text-2">
                        {formatDateRange(c.date_from, c.date_to, false)} · {c.applicant.org.name}
                      </span>
                    </div>
                    <StatusBadge status={c.status as Status} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
