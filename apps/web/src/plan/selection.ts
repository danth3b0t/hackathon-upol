import { describeSegments, type SegmentsDescription } from "@uzavirky/api-client";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { unwrap } from "#lib/api";
import { lineLength } from "#lib/geo";
import { useAppSearch } from "#lib/search";
import { useMapData } from "../map/map-data";

export interface SelectedSection {
  section: string;
  street: string;
  extent: string | null;
  /** "oba směry" or "směr …" */
  direction: string;
  lengthM: number;
  edges: string[];
}

/** The draft's sections (URL seg[]) resolved against the network, with the server's owner/reviewer check. */
export function useSelection() {
  const { seg } = useAppSearch();
  const { index } = useMapData();
  const sections = useMemo<SelectedSection[]>(() => {
    if (!index) return [];
    return seg.flatMap((section) => {
      const roads = index.section(section);
      const road = roads[0];
      if (!road) return [];
      return [
        {
          section,
          street: road.properties.name ?? "Silnice bez názvu",
          extent: index.extent(road),
          direction: roads.length === 2 ? "oba směry" : index.direction(road),
          lengthM: lineLength(road.geometry.coordinates),
          edges: roads.map((r) => r.properties.id),
        },
      ];
    });
  }, [index, seg]);
  const edges = useMemo(() => sections.flatMap((s) => s.edges), [sections]);
  const describe = useQuery({
    queryKey: ["/api/segments/describe", edges],
    queryFn: ({ signal }) => unwrap<SegmentsDescription>(describeSegments({ edges }, { signal })),
    enabled: edges.length > 0,
    staleTime: Infinity,
    retry: false,
  });
  const totalM = sections.reduce((a, s) => a + s.lengthM, 0);
  const owners = describe.data?.owners ?? [];
  return {
    sections,
    edges,
    totalM,
    describe,
    mixedOwners: owners.length > 1,
    reviewer: describe.data?.reviewer ?? null,
  };
}

/** Rows grouped by street + direction, in selection order. */
export function groupSections(sections: SelectedSection[]) {
  const groups = new Map<string, { street: string; direction: string; rows: SelectedSection[] }>();
  for (const s of sections) {
    const key = s.street + "|" + s.direction;
    const g = groups.get(key) ?? { street: s.street, direction: s.direction, rows: [] };
    g.rows.push(s);
    groups.set(key, g);
  }
  return [...groups.values()];
}
