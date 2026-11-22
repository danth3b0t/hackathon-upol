import "maplibre-gl/dist/maplibre-gl.css";
import {
  detoursModule,
  draftModule,
  entry,
  hourReadings,
  MapStage,
  type PlannedClosure,
  plannedModule,
  trafficModule,
  useStageMap,
} from "@uzavirky/map";
import { activeOn, useClosuresAround } from "#lib/closures";
import { type Status, statusLabel } from "#components/status-badge";
import { usePlannerClosures } from "../planner/planner-list";
import { formatDateRange, formatWindow } from "#lib/format";
import { type ReactNode, useMemo } from "react";
import { useIsPhone } from "#lib/media";
import { useAppSearch, useSetSearch } from "#lib/search";
import { setDetourHighlight, useDetourHighlight, useMapData, usePreview } from "../map/map-data";
import { reliableReadings, shortEdges } from "../map/reliable";
import { useResultView } from "../map/result-view";
import { useDetailSections } from "../features/lifecycle/map-focus";
import { useJobLock } from "../plan/jobs";

const OLOMOUC: [number, number][] = [
  [17.2, 49.56],
  [17.3, 49.62],
];

/** Toggles a whole section (both directions) in the draft; first selection starts step 1 of the wizard. */
export function useToggleSection() {
  const { seg } = useAppSearch();
  const set = useSetSearch();
  /** Toggles a section, or with 'sections' the whole chain around it (removed when the clicked one is selected). */
  return (section: string, sections: string[] = [section]) => {
    const next = seg.includes(section)
      ? seg.filter((s) => !sections.includes(s))
      : [...seg, ...sections.filter((s) => !seg.includes(s))];
    set({ seg: next, step: 1, tab: "plan", mode: "doprava" });
  };
}

/** The shared MapLibre stage with traffic and draft layers; overlays are children. */
export function MapArea({ children }: { children?: ReactNode }) {
  const { network, index, base, topo } = useMapData();
  // A map click selects the section chain between cross streets (both directions); hover previews it.
  const expand = useMemo(
    () =>
      topo && index
        ? (s: string) => [...new Set((topo.sectionChain(s)?.edges ?? [s]).map(index.sectionId))]
        : undefined,
    [topo, index],
  );
  const { hour, seg, mode } = useAppSearch();
  const phone = useIsPhone();
  const toggle = useToggleSection();
  const { locked } = useJobLock();
  const focus = usePreview();
  const { date, status } = useAppSearch();
  const around = useClosuresAround(date);
  const plannerQ = usePlannerClosures();
  const planning = mode === "planovane";
  const planned = useMemo(() => (index ? plannedModule(index) : null), [index]);
  const plannedClosures = useMemo<PlannedClosure[]>(
    () =>
      index
        ? (planning
            ? (plannerQ.data?.items ?? []).filter((c) => status === "vse" || c.status === status)
            : around.items.filter((c) => activeOn(c, date))
          ).map((c) => ({
            id: String(c.id),
            sections: [...new Set(c.edges.map((e) => index.sectionId(e)))],
            from: c.date_from,
            to: c.date_to,
            chip: formatDateRange(c.date_from, c.date_to, false),
            title: c.title,
            detail: `${statusLabel(c.status as Status)} · ${formatDateRange(c.date_from, c.date_to)} · ${formatWindow(c.hour_from, c.hour_to)}`,
          }))
        : [],
    [index, around.items, date, planning, plannerQ.data, status],
  );
  const traffic = useMemo(
    () => (network && index ? trafficModule(network, index) : null),
    [network, index],
  );
  const draft = useMemo(() => (index ? draftModule(index) : null), [index]);
  const result = useResultView();
  const highlight = useDetourHighlight();
  const detours = useMemo(() => detoursModule(), []);
  const short = useMemo(() => (network ? shortEdges(network) : new Set<string>()), [network]);
  const readings = useMemo(() => {
    const src = result.run ?? base;
    if (!src) return new Map();
    if (result.mode === "change") return hourReadings(src, hour, result.run?.delta);
    return reliableReadings(hourReadings(src, hour, null), short);
  }, [base, hour, result.run, result.mode, short]);
  const selected = useMemo(() => new Set(seg), [seg]);
  // The closure open in the Uzavírky detail is drawn like the draft (features/lifecycle).
  const detailSections = useDetailSections();
  const drawn = useMemo(
    () => (detailSections ? new Set(detailSections) : selected),
    [detailSections, selected],
  );
  const modules = useMemo(
    () =>
      traffic && draft
        ? [
            entry(traffic, {
              readings,
              mode: result.mode,
              muted: planning,
              // Objížďky view: routes only (traffic lines and their hit layers hidden).
              hidden: result.detoursOnly,
              selected,
              onSection:
                mode === "doprava" && !locked ? (s: string) => toggle(s, expand?.(s)) : undefined,
              focus,
              expand,
            }),
            entry(draft, { sections: drawn }),
            ...(planned
              ? [entry(planned, { closures: plannedClosures, date: planning ? null : date })]
              : []),
            ...(result.routes.length
              ? [entry(detours, { routes: result.routes, highlight, onHover: setDetourHighlight })]
              : []),
          ]
        : [],
    // toggle is recreated every render; the module only needs the latest one at click time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      traffic,
      draft,
      planned,
      plannedClosures,
      date,
      readings,
      selected,
      drawn,
      mode,
      focus,
      expand,
      locked,
      result.mode,
      result.detoursOnly,
      result.routes,
      highlight,
      detours,
    ],
  );
  const view = useMemo(
    () => ({
      id: "planner",
      label: "Mapa dopravy",
      testId: "map-region",
      bounds: OLOMOUC,
      doubleClickZoom: false,
      padding: () =>
        phone
          ? { top: 72, bottom: 140, left: 16, right: 16 }
          : { top: 16, bottom: 16, left: 16, right: 412 },
    }),
    [phone],
  );
  return (
    <div className="absolute inset-0 bg-[var(--map-land)]">
      <MapStage view={view} modules={modules}>
        <MapReady loaded={!!traffic && !!base} />
        {children}
      </MapStage>
    </div>
  );
}

function MapReady({ loaded }: { loaded: boolean }) {
  const map = useStageMap();
  return <span hidden data-testid="map-ready" data-ready={String(loaded && !!map)} />;
}
