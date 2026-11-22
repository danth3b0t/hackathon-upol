import type { DetourResult } from "@uzavirky/api-client";
import { type DetourLoad, getDetourLoad } from "@uzavirky/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "#components/ui/button";
import { type DetourState, unwrap, useDetours } from "#lib/api";
import { formatNumber, formatSigned, withUnit } from "#lib/format";
import { cn } from "#lib/utils";
import {
  setDetourHighlight,
  setDetourLeg,
  useDetourHighlight,
  useDetourLeg,
} from "../map/map-data";
import { useSelection } from "./selection";

export const CATEGORIES = [
  { id: "car", label: "Osobní vozidla" },
  { id: "truck", label: "Nákladní vozidla nad 3,5 t" },
  { id: "mhd", label: "Autobusy MHD" },
] as const;
export type Category = (typeof CATEGORIES)[number]["id"];

interface CatResult {
  status: "ok" | "cut-off" | "not-allowed" | "error";
  deltaKm?: number;
  deltaMin?: number;
  detour?: { via?: string[]; coords: [number, number][] };
}

const STATUS_TEXT: Record<Exclude<CatResult["status"], "ok">, string> = {
  "cut-off": "Objížďka neexistuje – úsek nelze objet",
  "not-allowed": "Tato kategorie úsekem neprojíždí ani bez uzavírky",
  error: "Objížďku se nepodařilo spočítat",
};

/** Detours per vehicle category for the selected sections (D-07 list, D-07c / D-15 cards). */
export function DetourList({ runKey, edges: fixed }: { runKey?: string | null; edges?: string[] }) {
  const selection = useSelection();
  const edges = fixed ?? selection.edges;
  const q = useDetours(edges);
  const leg = useDetourLeg();
  const setLeg = setDetourLeg;
  return (
    <section
      aria-labelledby="detours-title"
      className="flex flex-col gap-2"
      data-testid="detour-list"
    >
      <h3 id="detours-title" className="text-sm font-bold">
        Objížďky
      </h3>
      <DetourBody
        state={q.data}
        loading={q.isLoading}
        error={q.isError}
        leg={leg}
        onLeg={setLeg}
        edges={edges}
        runKey={runKey ?? null}
      />
    </section>
  );
}

function DetourBody({
  state,
  loading,
  error,
  runKey,
  leg,
  onLeg,
  edges,
}: {
  state: DetourState | undefined;
  loading: boolean;
  error: boolean;
  leg: number;
  onLeg: (i: number) => void;
  edges: string[];
  runKey: string | null;
}) {
  const qc = useQueryClient();
  const highlight = useDetourHighlight();
  if (loading) return <p className="text-sm text-text-2">Objížďky se počítají…</p>;
  if (error || !state || state.kind === "error")
    return (
      <div className="flex flex-col items-start gap-1 text-sm">
        <p>Objížďky se nepodařilo načíst.</p>
        <Button
          variant="tertiary"
          onClick={() => qc.invalidateQueries({ queryKey: ["/api/detours", edges] })}
        >
          Zkusit znovu
        </Button>
      </div>
    );
  if (state.kind === "pending") {
    const j = state.job;
    return (
      <p className="text-sm text-text-2" role="status">
        Objížďky se počítají… {j.callsTotal > 0 && `${j.callsDone} z ${j.callsTotal} dotazů`}
        {j.queuePosition > 0 && ` · ve frontě: ${j.queuePosition}`}
        {j.etaS > 0 && ` · ≈ ${formatNumber(Math.ceil(j.etaS))} s`}
      </p>
    );
  }
  const result: DetourResult = state.result;
  const legs = result.legs as unknown as {
    direction?: string;
    results: Record<Category, CatResult>;
  }[];
  if (legs.length === 0)
    return <p className="text-sm text-text-2">Pro vybrané úseky nejsou objížďky potřeba.</p>;
  const current = legs[Math.min(leg, legs.length - 1)]!;
  return (
    <>
      {legs.length > 1 && (
        <div role="group" aria-label="Směr jízdy" className="flex flex-wrap gap-2">
          {legs.map((l, i) => (
            <Button
              key={i}
              variant={i === leg ? "default" : "secondary"}
              aria-pressed={i === leg}
              className={cn(i === leg && "bg-foreground hover:bg-foreground")}
              onClick={() => onLeg(i)}
            >
              směr {l.direction}
            </Button>
          ))}
        </div>
      )}
      <ul className="flex flex-col gap-1.5">
        {CATEGORIES.map((c, i) => {
          const r = current.results[c.id];
          const key = `${c.id}|${Math.min(leg, legs.length - 1)}`;
          const status = r?.status ?? "error";
          return (
            <li
              key={c.id}
              data-testid="detour-route"
              data-category={c.id}
              data-status={status}
              tabIndex={status === "ok" ? 0 : undefined}
              onMouseEnter={() => status === "ok" && setDetourHighlight(key)}
              onMouseLeave={() => setDetourHighlight(null)}
              onFocus={() => status === "ok" && setDetourHighlight(key)}
              onBlur={() => setDetourHighlight(null)}
              className={cn(
                "flex items-start gap-2 rounded-lg p-2 outline-offset-2",
                highlight === key && "bg-surface-tint",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex size-[26px] shrink-0 items-center justify-center rounded-full border-2 border-white text-sm font-bold text-white",
                  status === "ok" ? "bg-detour" : "bg-brand-grey",
                )}
              >
                {i + 1}
              </span>
              <div className="flex flex-col gap-0.5 text-sm">
                <span>
                  {c.label}
                  {status === "ok" && r?.detour?.via?.length
                    ? ` · přes ${r.detour.via.join(", ")}`
                    : ""}
                </span>
                {status === "ok" && c.id === "car" && runKey && r?.detour && (
                  <BusiestStreet runKey={runKey} coords={r.detour.coords} />
                )}
                <span className="text-xs text-text-2">
                  {status === "ok"
                    ? `${withUnit(formatSigned(r!.deltaKm ?? 0, 1), "km")} · ${withUnit(formatSigned(Math.round(r!.deltaMin ?? 0)), "min")} · bez kongescí`
                    : STATUS_TEXT[status]}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-text-2" data-testid="detour-attribution">
        {result.attribution}
      </p>
    </>
  );
}

/** "nejvíce zatížená ulice +N voz/h" on the car detour, from the day's impact result; hidden when unknown. */
function BusiestStreet({ runKey, coords }: { runKey: string; coords: [number, number][] }) {
  const q = useQuery({
    queryKey: ["detour-load", runKey, coords.length, coords[0], coords.at(-1)],
    queryFn: ({ signal }) => unwrap<DetourLoad>(getDetourLoad(runKey, { coords }, { signal })),
    staleTime: Infinity,
    retry: false,
  });
  const b = q.data?.busiest_street;
  if (!b?.name || b.d_flow <= 0) return null;
  return (
    <span className="text-xs" data-testid="detour-busiest">
      Nejvíce zatížená ulice: {b.name} {withUnit(formatSigned(Math.round(b.d_flow)), "voz/h")}
    </span>
  );
}
