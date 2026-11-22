import { useQuery } from "@tanstack/react-query";
import { apiGet } from "#lib/api";
import { formatNumber } from "#lib/format";

interface GehLine {
  adjust: "car" | "raw";
  n: number;
  counters: number;
  lt5Pct: number;
  lt10Pct: number;
  medianGeh: number;
  highFlow: { n: number; lt5Pct: number };
  lowFlow: { n: number; lt5Pct: number };
  pass: boolean;
}
interface GehFile {
  meta: {
    dayType: string;
    calibrated: boolean;
    fit: string;
    carShare: { value: number; source: string; assumption: string };
    guideline: { lt5Pct: number };
    countersScored: number;
    countersExcluded: number;
    comparison?: { fit: string; headline: { car: GehLine; raw: GehLine } };
    validation?: {
      splits: {
        split: string;
        holdoutB: {
          counters: number;
          dua: { uncalibrated: { car: { lt5Pct: number } }; x2: { car: { lt5Pct: number } } };
        };
      }[];
    };
  };
  summary: (GehLine & { scope: string; hours: string })[];
  counters: {
    id: string;
    name: string;
    status: string;
    band: string | null;
    daytimeMedianGehCar: number | null;
    daytimeMedianGeh: number | null;
  }[];
}

const pct = (v: number) => `${formatNumber(v, 1)}\u00A0%`;

/** "Podklady" tab: model status and GEH against the development counters (the only place for model status). */
export function PodkladyPanel() {
  const q = useQuery({
    queryKey: ["static", "geh.json"],
    queryFn: ({ signal }) => apiGet<GehFile>(import.meta.env.BASE_URL + "data/geh.json", signal),
    staleTime: Infinity,
  });
  if (q.isLoading) return <p className="text-sm text-text-2">Načítáme podklady…</p>;
  if (q.isError || !q.data)
    return <p className="text-sm text-text-2">Podklady modelu se nepodařilo načíst.</p>;
  const { meta, summary, counters } = q.data;
  const car = summary.find((s) => s.scope === "all" && s.adjust === "car");
  const raw = summary.find((s) => s.scope === "all" && s.adjust === "raw");
  const splits = meta.validation?.splits ?? [];
  // Main figure: alternate-site halves (comparable sizes); the by-source splits are too uneven (8 vs 25).
  const alternate = splits.filter((s) => s.split.startsWith("alternate-sites"));
  const bySource = splits.filter((s) => !s.split.startsWith("alternate-sites"));
  const sourceCounters = bySource.map((s) => s.holdoutB.counters);
  const scored = counters
    .filter((c) => c.status === "scored")
    .sort((a, b) => (b.daytimeMedianGehCar ?? 0) - (a.daytimeMedianGehCar ?? 0));
  return (
    <>
      <section className="flex flex-col gap-1">
        <h2 className="text-sm font-bold">Stav modelu</h2>
        <p className="text-sm">
          Model: {meta.calibrated ? "kalibrováno" : "nekalibrováno"} · pracovní den ·{" "}
          {meta.countersScored} sčítačů v hodnocení
        </p>
        <p className="text-xs text-text-2">
          Výsledky jsou modelový odhad pro osobní auta, ne aktuální provoz.
        </p>
      </section>
      {car && raw && (
        <section aria-labelledby="geh-title" className="flex flex-col gap-2">
          <h2 id="geh-title" className="text-sm font-bold">
            Shoda se sčítači (GEH &lt; 5, 6–20 h)
          </h2>
          <dl className="flex flex-col">
            <div className="flex items-baseline justify-between border-b border-divider py-1.5">
              <dt className="text-sm">
                Osobní auta (sčítače × {formatNumber(meta.carShare.value, 2)})
              </dt>
              <dd className="text-2xl font-bold">{pct(car.lt5Pct)}</dd>
            </div>
            <div className="flex items-baseline justify-between border-b border-divider py-1.5">
              <dt className="text-sm">Všechna vozidla (surová data)</dt>
              <dd className="text-lg font-bold">{pct(raw.lt5Pct)}</dd>
            </div>
            <div className="flex items-baseline justify-between py-1.5 text-sm">
              <dt>Doporučené minimum</dt>
              <dd>{pct(meta.guideline.lt5Pct)}</dd>
            </div>
          </dl>
          <p className="text-xs text-text-2">
            GEH &lt; 10: {pct(car.lt10Pct)} · medián GEH {formatNumber(car.medianGeh, 1)} · silný
            provoz {pct(car.highFlow.lt5Pct)}, slabý provoz {pct(car.lowFlow.lt5Pct)} (osobní auta).
          </p>
          <p className="rounded-lg bg-status-pending-bg p-3 text-xs text-status-pending">
            {car.pass ? "Model splňuje" : "Model nesplňuje"} doporučení {pct(meta.guideline.lt5Pct)}{" "}
            hodin s GEH &lt; 5. Hodnoty jsou vnitřní (in-sample): poptávka byla upravena podle týchž
            sčítačů, takže nejde o nezávislé ověření.
          </p>
          {meta.comparison && (
            <p className="text-xs text-text-2">
              Před úpravou poptávky: osobní auta {pct(meta.comparison.headline.car.lt5Pct)}, surová
              data {pct(meta.comparison.headline.raw.lt5Pct)}.
            </p>
          )}
          {alternate.length > 0 && (
            <p className="text-xs text-text-2" data-testid="geh-validation">
              Ověření na nepoužitých sčítačích (osobní auta, hodiny s GEH &lt; 5, před → po úpravě
              poptávky): střídavě rozdělené lokality{" "}
              {alternate
                .map(
                  ({ holdoutB: h }) =>
                    `${formatNumber(h.dua.uncalibrated.car.lt5Pct, 1)} → ${pct(h.dua.x2.car.lt5Pct)} (${h.counters} sčítačů)`,
                )
                .join(" a ")}
              .
              {bySource.length > 0 &&
                ` Další rozdělení podle zdroje se liší (${formatNumber(Math.min(...sourceCounters))}–${formatNumber(Math.max(...sourceCounters))} sčítačů).`}{" "}
              Jde o stejný typ dne a stejné období jako úprava, ne o ověření na skutečné uzavírce.
              Skupiny sčítačů jsou malé a úprava ×2 byla předtím zvolena na všech sčítačích.
            </p>
          )}
          <p className="text-xs text-text-2">
            Předpoklad: {meta.carShare.assumption} ({meta.carShare.source}).
          </p>
        </section>
      )}
      <section aria-labelledby="counters-title" className="flex flex-col gap-1">
        <h2 id="counters-title" className="text-sm font-bold">
          Sčítače ({scored.length}, vyřazeno {meta.countersExcluded})
        </h2>
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-text-2">
              <th className="py-1 font-normal">Místo</th>
              <th className="py-1 text-right font-normal">Medián GEH (auta)</th>
            </tr>
          </thead>
          <tbody>
            {scored.map((c) => (
              <tr key={c.id} className="border-t border-divider">
                <td className="py-1.5">{c.name}</td>
                <td className="py-1.5 text-right font-bold">
                  {c.daytimeMedianGehCar == null ? "–" : formatNumber(c.daytimeMedianGehCar, 1)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
