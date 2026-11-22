import { type Closure, type Conflict, findConflicts, getClosure } from "@uzavirky/api-client";
import { fitMap } from "@uzavirky/map";
import { useQuery } from "@tanstack/react-query";
import { CalendarXIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "#components/ui/button";
import { unwrap } from "#lib/api";
import { formatDateRange } from "#lib/format";
import { formatLength } from "#lib/geo";
import { useSetSearch } from "#lib/search";
import { useMapData } from "../map/map-data";

export interface ConflictTerm {
  from: string;
  to: string;
  days: number[];
  hourFrom: number;
  hourTo: number;
}

/** Value that only changes after it stopped changing for 'ms' (sections and term "settle"). */
function useSettled<T>(value: T, ms = 600) {
  const [v, setV] = useState(value);
  const key = JSON.stringify(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ms]);
  return v;
}

/**
 * D-13 "Možný souběh uzavírek": pending or approved closures nearby that overlap the term. Works signed out (the API
 * check is public); "Zobrazit" moves the map day to the first overlap and frames the other closure.
 */
export function ConflictBanner({
  edges,
  term,
  excludeId,
}: {
  edges: string[];
  term: ConflictTerm;
  excludeId?: number;
}) {
  const settled = useSettled({ edges, term, excludeId });
  const valid =
    settled.edges.length > 0 &&
    settled.term.from <= settled.term.to &&
    settled.term.days.length > 0 &&
    settled.term.hourFrom < settled.term.hourTo;
  const q = useQuery({
    queryKey: ["/api/conflicts", settled],
    queryFn: ({ signal }) =>
      unwrap<Conflict[]>(
        findConflicts(
          {
            edges: settled.edges,
            date_from: settled.term.from,
            date_to: settled.term.to,
            days: settled.term.days,
            hour_from: settled.term.hourFrom,
            hour_to: settled.term.hourTo,
            exclude_id: settled.excludeId ?? null,
          },
          { signal },
        ),
      ),
    enabled: valid,
    placeholderData: (prev) => prev,
  });
  const { index } = useMapData();
  const set = useSetSearch();
  const list = valid ? (q.data ?? []) : [];
  if (list.length === 0) return null;
  const first = list[0]!;
  const show = async (c: Conflict) => {
    set({ date: c.first_overlap });
    // The other closure's sections, when the API lets this user read it.
    const other = await unwrap<Closure>(getClosure(c.closure.id)).catch(() => null);
    const pts =
      other && index
        ? other.edges.flatMap(
            (e) => (index.byId.get(e)?.geometry.coordinates ?? []) as [number, number][],
          )
        : [];
    if (pts.length) fitMap(pts);
  };
  return (
    <div
      role="status"
      data-testid="conflict-banner"
      className="flex items-start gap-2 rounded-lg border border-status-pending bg-status-pending-bg py-2 pr-2 pl-3"
    >
      <CalendarXIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-status-pending" />
      <div className="flex flex-1 flex-col gap-1 pt-0.5">
        <p className="text-xs font-bold text-status-pending">Možný souběh uzavírek</p>
        <p className="text-xs">
          Termín se překrývá s uzavírkou {first.closure.title} (
          {formatDateRange(first.closure.date_from, first.closure.date_to)}) ·{" "}
          {first.distance_m < 5 ? "na stejném úseku" : formatLength(first.distance_m)}
          {list.length > 1 && ` a dalšími (${list.length - 1})`}
        </p>
      </div>
      <Button
        type="button"
        variant="tertiary"
        className="shrink-0 px-2"
        onClick={() => void show(first)}
        aria-label={`Zobrazit – ${first.closure.title}`}
      >
        Zobrazit
      </Button>
    </div>
  );
}
