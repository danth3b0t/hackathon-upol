import { CheckIcon, ChevronRightIcon, CircleAlertIcon, RotateCwIcon } from "lucide-react";
import { useState } from "react";
import { StatusBadge, type Status } from "#components/status-badge";
import { Button } from "#components/ui/button";
import { Skeleton } from "#components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "#components/ui/toggle-group";
import { type Closure, useClosures, useSession } from "#lib/api";
import { formatDateRange } from "#lib/format";
import { useSetSearch } from "#lib/search";

type Filter = "focus" | "approved" | "all";

/** Uzavírky tab: an applicant's own closures, or a reviewer's queue (design D-09). */
export function MyClosures() {
  const session = useSession();
  const user = session.data?.user;
  const reviewer = user?.role === "reviewer";
  const q = useClosures(reviewer ? { review: true } : { mine: true }, !!user);
  const [filter, setFilter] = useState<Filter>("focus");
  const set = useSetSearch();
  if (!user)
    return (
      <p className="text-sm text-text-2">
        Přihlaste se (ikona profilu vpravo nahoře) a uvidíte své uzavírky nebo uzavírky k posouzení.
      </p>
    );
  const items = q.data?.items ?? [];
  const focusStatus: Status[] = reviewer ? ["pending"] : ["draft", "pending"];
  const lists: Record<Filter, Closure[]> = {
    focus: items.filter((c) => focusStatus.includes(c.status as Status)),
    approved: items.filter((c) => c.status === "approved"),
    all: items,
  };
  const shown = [...lists[filter]].sort((a, b) => a.date_from.localeCompare(b.date_from));
  const labels: Record<Filter, string> = {
    focus: reviewer ? "K posouzení" : "Rozpracované",
    approved: "Schválené",
    all: "Vše",
  };
  const open = (c: Closure) =>
    set({
      tab: "plan",
      mode: "doprava",
      closure: String(c.id),
      seg: c.edges,
      step: 3,
      date: c.date_from,
      view: "zmena",
    });
  return (
    <>
      <h2 className="text-sm font-bold">{reviewer ? "K posouzení" : "Moje uzavírky"}</h2>
      <ToggleGroup
        aria-label="Filtr stavu"
        value={[filter]}
        onValueChange={(v) => v[0] && setFilter(v[0] as Filter)}
        className="flex-wrap"
      >
        {(["focus", "approved", "all"] as const).map((f) => (
          <ToggleGroupItem
            key={f}
            value={f}
            className="h-11 gap-1.5 rounded-full! border border-border-strong bg-white px-3 text-xs data-[pressed]:border-foreground data-[pressed]:bg-foreground data-[pressed]:font-bold data-[pressed]:text-white"
          >
            {filter === f && <CheckIcon aria-hidden />}
            {labels[f]}
            {q.data && ` (${lists[f].length})`}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {q.isLoading ? (
        <div
          role="status"
          aria-label="Načítání uzavírek"
          data-testid="loading-state"
          className="flex flex-col gap-2"
        >
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : q.isError ? (
        <div
          data-testid="error-state"
          data-kind="list"
          className="flex flex-col items-start gap-2 rounded-lg bg-surface-subtle p-4"
        >
          <p className="flex items-center gap-2 text-sm font-bold">
            <CircleAlertIcon aria-hidden className="size-4 text-status-rejected" />
            Seznam uzavírek se nepodařilo načíst
          </p>
          <Button variant="secondary" onClick={() => q.refetch()}>
            <RotateCwIcon aria-hidden />
            Zkusit znovu
          </Button>
        </div>
      ) : shown.length === 0 ? (
        <p
          data-testid="empty-state"
          className="rounded-lg bg-surface-subtle p-4 text-sm text-text-2"
        >
          {reviewer
            ? "Žádné uzavírky nečekají na vaše posouzení."
            : "Zatím tu nic není. Návrh založíte v záložce Plán."}
        </p>
      ) : (
        <ul data-testid="closure-list">
          {shown.map((c) => (
            <li
              key={c.id}
              data-testid="closure-row"
              data-closure-id={c.id}
              data-status={c.status}
              className="border-b border-divider"
            >
              <button
                type="button"
                onClick={() => open(c)}
                className="flex min-h-11 w-full items-center gap-2 px-2 py-3 text-left hover:bg-surface-subtle"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-sm font-bold">{c.title}</span>
                  <span className="text-xs text-text-2">
                    {formatDateRange(c.date_from, c.date_to, false)} · {c.applicant.org.name}
                  </span>
                  <StatusBadge status={c.status as Status} className="self-start" />
                </span>
                <ChevronRightIcon aria-hidden className="size-5 shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
