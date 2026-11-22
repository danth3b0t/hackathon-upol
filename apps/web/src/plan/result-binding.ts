import { useClosure } from "#lib/api";
import { useAppSearch } from "#lib/search";
import { sameEdges, sameTerm, useTermDraft } from "./draft-state";
import { useSelection } from "./selection";

/**
 * The result belongs to one saved closure revision. It is stale as soon as the sections on screen or the unsaved
 * Termín values differ from that revision; then no result, overlay or Dopad step is shown until recomputed.
 */
export function useResultBinding() {
  const { closure } = useAppSearch();
  const c = useClosure(closure ? Number(closure) : undefined);
  const { edges } = useSelection();
  const term = useTermDraft(closure ?? "new");
  const saved = c.data;
  const sectionsChanged = !!saved && edges.length > 0 && !sameEdges(saved.edges, edges);
  const termChanged =
    !!saved &&
    !!term &&
    !sameTerm(term, {
      title: saved.title,
      from: saved.date_from,
      to: saved.date_to,
      days: saved.days,
      hourFrom: saved.hour_from,
      hourTo: saved.hour_to,
    });
  return { closure: saved, stale: sectionsChanged || termChanged, sectionsChanged, termChanged };
}
