import { CONGESTION_LABELS, TOKENS } from "./tokens";

/** Legend content for the design's "Legenda" component (256 px, words only, no numbers on the scale). */
export interface Legend {
  title: string;
  /** Colour scale with its word labels (labels may be fewer than colours: ends + middle). */
  scale: { colors: string[]; labels: string[] } | null;
  rows: LegendRow[];
}
export interface LegendRow {
  kind: "draft" | "planned" | "detour" | "date";
  label: string;
  /** Line colour of the swatch ('date' rows show the date chip instead). */
  color: string;
}

export type LegendMode = "traffic" | "change" | "planned";

/** What the legend shows for the active map mode and the layers present. */
export function legendFor(
  mode: LegendMode,
  present: { draft?: boolean; planned?: boolean; detours?: boolean } = {},
): Legend {
  const rows: LegendRow[] = [];
  const draft = (label: string): LegendRow => ({
    kind: "draft",
    label,
    color: TOKENS.closureDraft,
  });
  const planned: LegendRow = {
    kind: "planned",
    label: "Plánovaná uzavírka",
    color: TOKENS.closurePlanned,
  };
  const detour: LegendRow = { kind: "detour", label: "Objížďka", color: TOKENS.detour };
  if (mode === "planned") {
    rows.push(planned, { kind: "date", label: "Termín uzavírky", color: TOKENS.closurePlanned });
    if (present.draft) rows.push(draft("Návrh uzavírky"));
    return { title: "Plánované uzavírky", scale: null, rows };
  }
  if (present.draft) rows.push(draft("Uzavírka"));
  if (mode === "traffic" && present.planned) rows.push(planned);
  if (present.detours) rows.push(detour);
  if (mode === "change") {
    return {
      title: "Změna provozu",
      rows,
      scale: {
        colors: [
          TOKENS.impactLessStrong,
          TOKENS.impactLessMild,
          TOKENS.impactZero,
          TOKENS.impactMoreMild,
          TOKENS.impactMoreStrong,
        ],
        labels: ["▼ ubude", "beze změny", "▲ přibude"],
      },
    };
  }
  return {
    title: "Provoz",
    rows,
    scale: { colors: [...TOKENS.traffic], labels: [...CONGESTION_LABELS] },
  };
}
