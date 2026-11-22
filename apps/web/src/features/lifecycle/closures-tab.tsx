import { CheckIcon, ChevronRightIcon, CircleAlertIcon, RotateCwIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { StatusBadge, TimeBadge } from "#components/status-badge";
import { Button } from "#components/ui/button";
import { Skeleton } from "#components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "#components/ui/toggle-group";
import { type Closure, useClosures, useSession } from "#lib/api";
import { formatDateRange } from "#lib/format";
import { useAppSearch, useSetSearch } from "#lib/search";
import { useMapData } from "../../map/map-data";
import { ClosureDetail } from "./closure-detail";
import { fitClosure } from "./map-focus";
import { closureDay, FILTERS, type ListFilter, matchesFilter, type Role } from "./lifecycle";

const ALL_STATUSES = ["draft", "pending", "approved", "rejected", "withdrawn"];

/** The closures of the signed-in user: own (applicant) or assigned for review (reviewer). */
export function useMyClosures() {
  const session = useSession();
  const user = session.data?.user;
  const role: Role | null = user ? (user.role === "reviewer" ? "reviewer" : "applicant") : null;
  const q = useClosures(
    role === "reviewer"
      ? { review: true, status: ALL_STATUSES.slice(1) }
      : { mine: true, status: ALL_STATUSES },
    !!role,
  );
  return { role, user, q };
}

/** "Uzavírky" tab: Moje uzavírky (applicant) / K posouzení (reviewer, D-09), or a closure detail. */
export function ClosuresTab() {
  const { detail } = useAppSearch();
  const { role, q } = useMyClosures();
  if (detail != null) return <ClosureDetail key={detail} id={detail} role={role} />;
  return <ClosureList role={role} q={q} />;
}

function ClosureList({ role, q }: { role: Role | null; q: ReturnType<typeof useMyClosures>["q"] }) {
  const [filter, setFilter] = useState<ListFilter | null>(null);
  const set = useSetSearch();
  const { index } = useMapData();
  const heading = useRef<HTMLHeadingElement>(null);
  const { tab, date, hour } = useAppSearch();
  // Coming back from a detail: put focus on the list heading instead of losing it.
  useEffect(() => {
    if (tab === "uzavirky" && document.activeElement === document.body) heading.current?.focus();
  }, [tab]);
  if (!role)
    return (
      <>
        <h2 className="text-sm font-bold">Uzavírky</h2>
        <p className="text-sm text-text-2" data-testid="empty-state">
          Přihlaste se (ikona profilu vpravo nahoře) a uvidíte své uzavírky nebo uzavírky k
          posouzení.
        </p>
      </>
    );
  const active = filter ?? FILTERS[role][0]!.value;
  const items = q.data?.items ?? [];
  const shown = items
    .filter((c) => matchesFilter(c, active))
    .sort((a, b) => a.date_from.localeCompare(b.date_from) || a.id - b.id);
  const open = (c: Closure) => {
    if (c.status !== "draft")
      // Show a day and hour the closure applies to (day strip, KPI and map follow the URL).
      return set({
        detail: c.id,
        date: closureDay(c, date),
        ...(hour < c.hour_from || hour >= c.hour_to ? { hour: c.hour_from } : {}),
      });
    if (index) fitClosure(index, c.edges);
    set({
      tab: "plan",
      mode: "doprava",
      closure: String(c.id),
      seg: c.edges,
      step: 3,
      date: c.date_from,
      view: "zmena",
    });
  };
  return (
    <>
      <h2 ref={heading} tabIndex={-1} className="text-sm font-bold outline-none">
        {role === "reviewer" ? "K posouzení" : "Moje uzavírky"}
      </h2>
      <ToggleGroup
        aria-label="Filtr stavu"
        data-testid="closure-filter"
        value={[active]}
        onValueChange={(v) => v[0] && setFilter(v[0] as ListFilter)}
        className="flex-wrap justify-start"
      >
        {FILTERS[role].map((f) => (
          <ToggleGroupItem
            key={f.value}
            value={f.value}
            className="h-11 gap-1.5 rounded-full! border border-border-strong bg-white px-3 text-xs data-[pressed]:border-foreground data-[pressed]:bg-foreground data-[pressed]:font-bold data-[pressed]:text-white"
          >
            {active === f.value && <CheckIcon aria-hidden />}
            {f.label}
            {q.data && ` (${items.filter((c) => matchesFilter(c, f.value)).length})`}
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
          <p role="alert" className="flex items-center gap-2 text-sm font-bold">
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
          {role === "reviewer"
            ? active === "pending"
              ? "Žádné uzavírky nečekají na vaše posouzení."
              : "V tomto filtru nejsou žádné uzavírky."
            : items.length === 0
              ? "Zatím tu nic není. Návrh založíte v záložce Plán."
              : "V tomto filtru nejsou žádné uzavírky."}
        </p>
      ) : (
        <ul
          data-testid="closure-list"
          aria-label={role === "reviewer" ? "Uzavírky k posouzení" : "Moje uzavírky"}
        >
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
                className="flex min-h-11 w-full items-center gap-2 rounded-sm px-2 py-3 text-left outline-none hover:bg-surface-subtle focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-sm font-bold">{c.title}</span>
                  <span className="text-xs text-text-2">
                    {formatDateRange(c.date_from, c.date_to, false)} ·{" "}
                    {role === "reviewer"
                      ? c.applicant.org.name
                      : (c.reviewer?.name ?? "posuzovatel neurčen")}
                    {c.ref_no && (
                      <>
                        {" · "}
                        <span className="whitespace-nowrap">{c.ref_no}</span>
                      </>
                    )}
                  </span>
                  <span className="flex flex-wrap gap-1">
                    <StatusBadge status={c.status} />
                    {c.time_label && <TimeBadge label={c.time_label} />}
                  </span>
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
