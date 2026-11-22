import { ArrowRightIcon, MapPinIcon, PlusIcon, XIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { prefetchDetours } from "#lib/api";
import { Alert, AlertDescription } from "#components/ui/alert";
import { Button } from "#components/ui/button";
import { formatLength } from "#lib/geo";
import { plural } from "#lib/format";
import { useReducedMotion } from "#lib/media";
import { useAppSearch, useSetSearch } from "#lib/search";
import { setPreview } from "../map/map-data";
import { useSelection } from "./selection";

const USEK = ["úsek", "úseky", "úseků"] as const;

/** Step 1 "Úseky" (design D-05a). */
export function StepSections() {
  const { seg } = useAppSearch();
  const set = useSetSearch();
  const { sections, groups, edges, totalM, mixedOwners, reviewer, describe } = useSelection();
  // Eager detour prefetch: 1.5 s after the selection stops changing (server dedupes, drops superseded drafts).
  const edgeKey = edges.join(",");
  useEffect(() => {
    if (!edgeKey) return;
    const t = setTimeout(() => prefetchDetours(edgeKey.split(",")), 1500);
    return () => clearTimeout(t);
  }, [edgeKey]);
  const list = useRef<HTMLDivElement>(null);
  const remove = (section: string, i: number) => {
    set({ seg: seg.filter((s) => s !== section) });
    setPreview(null);
    // Focus moves to the next row's remove button (or the previous one at the end).
    requestAnimationFrame(() => {
      const buttons = list.current?.querySelectorAll<HTMLButtonElement>("[data-remove]");
      buttons?.[Math.min(i, buttons.length - 1)]?.focus();
    });
  };
  // A section added from the map or search: bring its group into view in the panel.
  const prevSeg = useRef(seg);
  const reduce = useReducedMotion();
  useEffect(() => {
    const added = seg.find((s) => !prevSeg.current.includes(s));
    prevSeg.current = seg;
    if (!added) return;
    const row = list.current?.querySelector(`[data-section="${CSS.escape(added)}"]`);
    row
      ?.closest("[data-testid=section-group]")
      ?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [seg, groups, reduce]);
  let flat = 0;
  return (
    <>
      <section
        aria-labelledby="sel-title"
        className="flex flex-col gap-1"
        ref={list}
        data-testid="selected-segments"
      >
        <h2 id="sel-title" className="text-sm font-bold">
          Vybrané úseky · <span data-testid="selected-length">{formatLength(totalM)}</span>
        </h2>
        {groups.map((g) => {
          const title = [g.street, g.extent, g.direction, formatLength(g.lengthM)]
            .filter(Boolean)
            .join(" · ");
          return (
            <div
              key={g.rows[0]!.section}
              className="flex flex-col gap-1"
              data-testid="section-group"
            >
              <div className="flex items-start gap-2 py-2">
                <MapPinIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
                <p className="flex-1 text-xs">
                  <span className="font-bold">{title}</span>
                  <span className="text-text-2"> · {plural(g.rows.length, USEK)}</span>
                </p>
              </div>
              <ul className="flex flex-col gap-1">
                {g.rows.map((s, n) => {
                  const i = flat++;
                  return (
                    <li
                      key={s.section}
                      data-section={s.section}
                      data-testid="selected-segment"
                      data-edge-id={s.edges[0]}
                      onMouseEnter={() => setPreview(s.section)}
                      onMouseLeave={() => setPreview(null)}
                      className="flex items-center gap-2 rounded-lg border border-divider bg-white py-1 pl-3 hover:bg-surface-subtle"
                    >
                      <span className="min-w-0 flex-1 text-sm">
                        {s.label ?? (g.rows.length > 1 ? `${n + 1}. úsek` : s.street)}
                      </span>
                      <span className="text-xs">{formatLength(s.lengthM)}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        data-remove
                        aria-label={`Odebrat úsek ${s.street}${s.extent ? " " + s.extent : ""}`}
                        onFocus={() => setPreview(s.section)}
                        onBlur={() => setPreview(null)}
                        onClick={() => remove(s.section, i)}
                      >
                        <XIcon aria-hidden />
                      </Button>
                    </li>
                  );
                })}
              </ul>
              {g.next.length > 0 && (
                <Button
                  variant="tertiary"
                  className="self-start"
                  data-testid="extend-chain"
                  aria-label={`Uzavřít navazující úseky – ${g.street}`}
                  onClick={() => set({ seg: [...seg, ...g.next.filter((n) => !seg.includes(n))] })}
                >
                  <PlusIcon aria-hidden />
                  Uzavřít navazující úseky
                </Button>
              )}
            </div>
          );
        })}
      </section>
      {mixedOwners ? (
        <Alert
          data-testid="owner-blocked"
          className="border-status-pending bg-status-pending-bg text-status-pending"
        >
          <AlertDescription className="text-status-pending">
            Úseky patří více vlastníkům – rozdělte uzavírku
          </AlertDescription>
        </Alert>
      ) : (
        reviewer && <p className="text-sm">Posuzovatel: {reviewer.name}</p>
      )}
      {describe.isError && (
        <p className="text-sm text-text-2">
          Posuzovatele se nepodařilo zjistit. Zkontrolujeme ho při odeslání.
        </p>
      )}
      <div className="flex-1" />
      <Button
        className="w-full"
        disabled={sections.length === 0 || mixedOwners}
        onClick={() => set({ step: 2 })}
      >
        <ArrowRightIcon aria-hidden />
        Pokračovat k termínu
      </Button>
    </>
  );
}
