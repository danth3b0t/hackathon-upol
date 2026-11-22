import { describeSegments, type SegmentsDescription } from "@uzavirky/api-client";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { unwrap } from "#lib/api";
import { lineLength } from "#lib/geo";
import { useAppSearch } from "#lib/search";
import type { Road } from "@uzavirky/map";
import { useMapData } from "../map/map-data";
import { streetGroups } from "./chain";

export interface SelectedSection {
  section: string;
  roads: Road[];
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
  const { index, topo } = useMapData();
  const sections = useMemo<SelectedSection[]>(() => {
    if (!index) return [];
    return seg.flatMap((section) => {
      const roads = index.section(section);
      const road = roads[0];
      if (!road) return [];
      return [
        {
          section,
          roads,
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
  // One group per street chain, both directions merged (map topology); rows are the selected sections in it.
  const groups = useMemo(
    () => (index && topo ? streetGroups(index, topo, sections) : []),
    [index, topo, sections],
  );
  // Street length closed (a both-direction piece counts once), as in the group headers.
  const totalM = groups.length
    ? groups.reduce((a, g) => a + g.lengthM, 0)
    : sections.reduce((a, s) => a + s.lengthM, 0);
  const owners = describe.data?.owners ?? [];
  return {
    sections,
    groups,
    edges,
    totalM,
    describe,
    mixedOwners: owners.length > 1,
    reviewer: describe.data?.reviewer ?? null,
  };
}
