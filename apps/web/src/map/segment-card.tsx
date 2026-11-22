import { closeMapCard, type SegmentCard, useMapCard, useProjected } from "@uzavirky/map";
import { useEffect, useMemo } from "react";
import { groupTexts } from "../plan/chain";
import { useMapData } from "./map-data";
import { cn } from "#lib/utils";

/** Card body shared by the floating card (desktop) and the bottom sheet (phone). Never shows ids. */
export function SegmentCardBody({ card, className }: { card: SegmentCard; className?: string }) {
  const { extent, hint } = useChainWording(card);
  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      <p className="text-sm font-bold">{card.street}</p>
      {extent && <p className="-mt-1.5 text-xs text-text-2-on-white">{extent}</p>}
      {card.directions.map((d) => (
        <div key={d.label} className="flex gap-2">
          <span
            aria-hidden
            className="mt-1 h-2.5 w-1 shrink-0 rounded-sm"
            style={{ background: d.color }}
          />
          <div className="flex flex-col gap-0.5">
            <p className="text-xs font-bold text-text-2">{d.label}</p>
            <p className="text-xs">{d.value}</p>
          </div>
        </div>
      ))}
      {hint && <p className="text-xs text-text-2">{hint}</p>}
    </div>
  );
}

/**
 * A click selects the whole chain between cross streets, so a clickable card names that stretch (groupEdges from/to)
 * and speaks of "úseky" when the chain has several.
 */
function useChainWording(card: SegmentCard) {
  const { index, topo } = useMapData();
  return useMemo(() => {
    if (!card.hint || !index || !topo) return { extent: card.extent, hint: card.hint };
    const first = index.section(card.section)[0]?.properties.id;
    const chain = first ? topo.sectionChain(first) : null;
    const group = chain ? topo.groupEdges(chain.edges)[0] : undefined;
    if (!chain || !group) return { extent: card.extent, hint: card.hint };
    const many = new Set(chain.edges.map(index.sectionId)).size > 1;
    return {
      extent: groupTexts(index, group).extent ?? card.extent,
      hint: !many
        ? card.hint
        : card.selected
          ? "Kliknutím odeberete úseky z výběru"
          : "Kliknutím přidáte úseky do výběru",
    };
  }, [card, index, topo]);
}

const W = 280;

/** Non-interactive card next to the hovered/focused/tapped section (design D-02). Esc closes it. */
export function FloatingSegmentCard() {
  const mc = useMapCard<SegmentCard>();
  const at = useProjected(mc?.lngLat);
  useEffect(() => {
    if (!mc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      closeMapCard();
      document.getElementById("map")?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [mc]);
  if (!mc || !at) return null;
  const card = mc.card as SegmentCard | { kind: "planned"; title: string } | undefined;
  if (!card || (card.kind !== "segment" && card.kind !== "planned")) return null;
  const vw = innerWidth;
  // Keep clear of the 380 px panel on the right.
  const left = Math.min(at.x + 16, vw - 412 - W - 8);
  const top = Math.max(16, at.y - 40);
  return (
    <div
      data-testid="segment-card"
      aria-hidden
      className="pointer-events-none absolute z-10 rounded-lg bg-white p-4 shadow-float"
      style={{ left: left < 16 ? at.x - W - 16 : left, top, width: W }}
    >
      {card.kind === "segment" ? (
        <SegmentCardBody card={card} />
      ) : (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs text-text-2-on-white">Plánovaná uzavírka</p>
          <p className="text-sm font-bold">{card.title}</p>
          <p className="text-xs">{mc.text.split(". ").slice(1).join(". ")}</p>
        </div>
      )}
    </div>
  );
}
