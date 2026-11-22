// The closure open in the Uzavírky detail, drawn on the map like a closure ("Uzavírka") and framed once.
import { fitMap } from "@uzavirky/map";
import { useEffect, useSyncExternalStore } from "react";
import { useMapData } from "../../map/map-data";

type Index = NonNullable<ReturnType<typeof useMapData>["index"]>;

/** Frames the closure's sections on the map; returns their section ids. */
export function fitClosure(index: Index, edges: string[]): string[] {
  const ids = [...new Set(edges.map((e) => index.sectionId(e)))];
  const pts = ids.flatMap((s) =>
    index.section(s).flatMap((r) => r.geometry.coordinates as [number, number][]),
  );
  // Zoom ≤ 15 keeps the cross streets around a short closure in view.
  if (pts.length) fitMap(pts, 15);
  return ids;
}

let sections: string[] | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Section ids of the closure shown in the detail, or null. */
export function useDetailSections() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => sections,
  );
}

/** Draws the closure's sections and frames them while the detail is open. */
export function useShowClosureOnMap(edges: string[] | undefined) {
  const { index } = useMapData();
  const key = edges?.join(",");
  useEffect(() => {
    if (!index || !edges?.length) return;
    sections = fitClosure(index, edges);
    emit();
    return () => {
      sections = null;
      emit();
    };
    // key stands for the edge list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, key]);
}
