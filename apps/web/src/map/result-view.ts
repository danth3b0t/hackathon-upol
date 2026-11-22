import {
  type DetourCategory,
  detourRoutes,
  type DetourResultLike,
  type DetourRoute,
} from "@uzavirky/map";
import { useMemo } from "react";
import { useDetours, useImpactDays, useImpactRun } from "#lib/api";
import { useAppSearch } from "#lib/search";
import { pickDay } from "../plan/step-impact";
import { useResultBinding } from "../plan/result-binding";
import { useSelection } from "../plan/selection";

const CATS: DetourCategory[] = ["car", "truck", "mhd"];

/** What the map shows for the result step: scenario run of the chosen day, change vs. total, detour routes. */
export function useResultView() {
  const { step, closure, date, view, seg } = useAppSearch();
  // Overlays belong to the saved revision; any unsaved change of sections or term hides them.
  const { stale } = useResultBinding();
  const active = step === 3 && !!closure && seg.length > 0 && !stale;
  const days = useImpactDays(active ? Number(closure) : undefined);
  const day = active ? pickDay(days.data ?? [], date) : undefined;
  const run = useImpactRun(day?.status === "done" ? day.key : null);
  const { edges } = useSelection();
  const detours = useDetours(edges, active);
  const routes = useMemo<DetourRoute[]>(() => {
    const d = detours.data;
    if (!active || d?.kind !== "result") return [];
    return CATS.flatMap((c) => detourRoutes(d.result as unknown as DetourResultLike, c));
  }, [active, detours.data]);
  return {
    active,
    run: active ? (run.data ?? null) : null,
    mode: (active && view === "zmena" && run.data?.delta ? "change" : "traffic") as
      | "change"
      | "traffic",
    detoursOnly: active && view === "objizdky",
    routes,
  };
}
