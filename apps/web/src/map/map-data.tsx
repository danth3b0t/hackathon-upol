import {
  type HourlyTraffic,
  indexNetwork,
  type Network,
  type NetworkIndex,
  useNetwork,
} from "@uzavirky/map";
import { useQuery } from "@tanstack/react-query";
import { createContext, type ReactNode, useContext, useMemo, useSyncExternalStore } from "react";
import { apiGet } from "#lib/api";

interface MapData {
  network: Network | null;
  index: NetworkIndex | null;
  /** Modelled base traffic (no closures) by hour. */
  base: HourlyTraffic | null;
  baseError: boolean;
}

const Ctx = createContext<MapData>({ network: null, index: null, base: null, baseError: false });

/** Loads the network and the base traffic once per page and shares them with the map and the panel. */
export function MapDataProvider({ children }: { children: ReactNode }) {
  const [network] = useNetwork();
  const index = useMemo(() => (network ? indexNetwork(network) : null), [network]);
  // One base run for now; day-type runs (weekday/saturday/sunday) replace it when sim-calib publishes them.
  const base = useQuery({
    queryKey: ["static", "traffic/base.json"],
    queryFn: ({ signal }) =>
      apiGet<HourlyTraffic>(import.meta.env.BASE_URL + "data/traffic/base.json", signal),
    staleTime: Infinity,
  });
  const value = useMemo(
    () => ({ network, index, base: base.data ?? null, baseError: base.isError }),
    [network, index, base.data, base.isError],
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
