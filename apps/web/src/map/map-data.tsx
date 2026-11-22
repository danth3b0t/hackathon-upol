import {
  type HourlyTraffic,
  buildTopology,
  indexNetwork,
  type Topology,
  type Network,
  type NetworkIndex,
  useNetwork,
} from "@uzavirky/map";
import { useQuery } from "@tanstack/react-query";
import { createContext, type ReactNode, useContext, useMemo, useSyncExternalStore } from "react";
import { apiGet } from "#lib/api";
import { dayType } from "#lib/dates";
import { useAppSearch } from "#lib/search";

const BASE_FILE = {
  weekday: "base-wd.json",
  saturday: "base-sat.json",
  sunday: "base-sun.json",
} as const;

interface MapData {
  network: Network | null;
  index: NetworkIndex | null;
  /** Junction graph for semantic selection (street chains, cross-street names). */
  topo: Topology | null;
  /** Modelled base traffic (no closures) by hour. */
  base: HourlyTraffic | null;
  baseError: boolean;
}

const Ctx = createContext<MapData>({
  network: null,
  index: null,
  topo: null,
  base: null,
  baseError: false,
});

/** Loads the network and the base traffic once per page and shares them with the map and the panel. */
export function MapDataProvider({ children }: { children: ReactNode }) {
  const [network] = useNetwork();
  const index = useMemo(() => (network ? indexNetwork(network) : null), [network]);
  const topo = useMemo(() => (network ? buildTopology(network) : null), [network]);
  // Base run of the selected date's day type (holidays = Sunday); the previous one stays while the next loads.
  const { date } = useAppSearch();
  const file = BASE_FILE[dayType(date)];
  const base = useQuery({
    queryKey: ["static", "traffic", file],
    queryFn: ({ signal }) =>
      apiGet<HourlyTraffic>(import.meta.env.BASE_URL + "data/traffic/" + file, signal),
    staleTime: Infinity,
    placeholderData: (prev) => prev,
  });
  const value = useMemo(
    () => ({ network, index, topo, base: base.data ?? null, baseError: base.isError }),
    [network, index, topo, base.data, base.isError],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useMapData = () => useContext(Ctx);

// Section highlighted from the panel (search preview with arrow keys, hover over a selected row).
let preview: string | null = null;
const listeners = new Set<() => void>();
export function setPreview(section: string | null) {
  if (section === preview) return;
  preview = section;
  listeners.forEach((l) => l());
}
export function usePreview() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => preview,
  );
}

// Detour route highlighted from the panel or the map ("category|leg").
/** Direction (leg) of the detours shown in the panel cards; the map draws the same one. */
let detourLeg = 0;
const legListeners = new Set<() => void>();
export function setDetourLeg(leg: number) {
  if (leg === detourLeg) return;
  detourLeg = leg;
  legListeners.forEach((l) => l());
}
export function useDetourLeg() {
  return useSyncExternalStore(
    (l) => (legListeners.add(l), () => legListeners.delete(l)),
    () => detourLeg,
  );
}

let detourHighlight: string | null = null;
const detourListeners = new Set<() => void>();
export function setDetourHighlight(key: string | null) {
  if (key === detourHighlight) return;
  detourHighlight = key;
  detourListeners.forEach((l) => l());
}
export function useDetourHighlight() {
  return useSyncExternalStore(
    (l) => {
      detourListeners.add(l);
      return () => detourListeners.delete(l);
    },
    () => detourHighlight,
  );
}
