import { type Legend, type LegendMode, LegendSwatch, legendFor } from "@uzavirky/map";
import { cn } from "#lib/utils";

const VARIANT: Record<LegendMode, string> = {
  traffic: "provoz",
  change: "zmena",
  planned: "planovane",
};

/** Words-only legend, 256 px (design "Legenda"). */
export function MapLegend({
  mode,
  present,
  legend: given,
  className,
}: {
  mode: LegendMode;
  /** A ready legend (Objížďky view: detoursLegend) instead of the mode's. */
  legend?: Legend;
  present?: { draft?: boolean; planned?: boolean; detours?: boolean };
  className?: string;
}) {
  const legend = given ?? legendFor(mode, present);
  return (
    <section
      aria-label={`Legenda: ${legend.title}`}
      data-testid="legend"
      data-variant={VARIANT[mode]}
      className={cn("flex w-64 flex-col gap-2.5 rounded-lg bg-white p-4 shadow-float", className)}
    >
      <h2 className="text-sm font-bold">{legend.title}</h2>
      {legend.scale && (
        <div>
          <div aria-hidden className="flex h-2 overflow-hidden rounded-sm">
            {legend.scale.colors.map((c) => (
              <span key={c} className="flex-1" style={{ background: c }} />
            ))}
          </div>
          <ul className="mt-1 flex justify-between text-xs text-text-2">
            {legend.scale.labels.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>
      )}
      {legend.rows.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-xs">
          {legend.rows.map((r) => (
            <li key={r.label} className="flex items-center gap-2">
              {r.kind === "detour" ? (
                <LegendSwatch kind="detour" route={r.route} />
              ) : r.kind === "date" ? (
                <span className="rounded-sm border border-closure-planned px-1.5 py-0.5 font-bold">
                  {"3.\u00A05."}
                </span>
              ) : (
                <span
                  aria-hidden
                  className="h-1 w-6 rounded-sm"
                  style={
                    r.kind === "planned"
                      ? {
                          background: `repeating-linear-gradient(135deg,${r.color} 0 2px,transparent 2px 4px)`,
                          height: 6,
                        }
                      : r.kind === "draft"
                        ? {
                            background: `repeating-linear-gradient(90deg,${r.color} 0 6px,#fff 6px 9px)`,
                            outline: "1px solid #fff",
                          }
                        : { background: r.color }
                  }
                />
              )}
              {r.label}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
