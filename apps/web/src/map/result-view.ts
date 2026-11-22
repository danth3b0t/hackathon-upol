import {
  DETOUR_CATEGORIES,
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
import { useDetourLeg } from "./map-data";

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
  const leg = useDetourLeg();
  const detours = useDetours(edges, active);
  const routes = useMemo<DetourRoute[]>(() => {
    const d = detours.data;
    if (!active || d?.kind !== "result") return [];
    // Badge number = category position = panel card number; same direction (leg) as the cards.
    return DETOUR_CATEGORIES.flatMap((c) =>
      detourRoutes(d.result as unknown as DetourResultLike, c.id, leg),
    );
  }, [active, detours.data, leg]);
  // "Změna" needs the day's scenario run; say why it is missing instead of showing base traffic as if it were it.
  const changeMissing: "pending" | "not-computed" | "unavailable" | null =
    active && view === "zmena" && day && !run.data?.delta
      ? day.status === "queued" ||
        day.status === "running" ||
        (day.status === "done" && run.isLoading)
        ? "pending"
        : day.status === "missing" || day.status === "cancelled"
          ? "not-computed"
          : "unavailable"
      : null;
  return {
    active,
    run: active ? (run.data ?? null) : null,
    mode: (active && view === "zmena" && run.data?.delta ? "change" : "traffic") as
      | "change"
      | "traffic",
    detoursOnly: active && view === "objizdky",
    routes,
    changeMissing,
  };
}
