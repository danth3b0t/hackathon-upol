import { useBasemapOff, useMapError } from "@uzavirky/map";
import { HourglassIcon, MapIcon } from "lucide-react";
import { useState } from "react";
import { formatDateWithWeekday, formatHour } from "#lib/format";
import { useAppSearch } from "#lib/search";
import { useMapData } from "./map-data";
import { useResultView } from "./result-view";

/** System notices over the map: loading (D-20b), basemap failed (D-20d), no WebGL. */
export function MapNotices() {
  const { network, base, baseError } = useMapData();
  const basemapOff = useBasemapOff();
  const mapError = useMapError();
  const { date, hour } = useAppSearch();
  const result = useResultView();
  const [dismissed, setDismissed] = useState(false);
  if (mapError)
    return (
      <div
        role="alert"
        data-testid="error-state"
        data-kind="map"
        className="absolute top-[84px] left-1/2 z-10 w-[520px] max-w-[calc(100%-32px)] -translate-x-1/2 rounded-lg border border-status-rejected bg-white px-4 py-3 text-sm shadow-float"
      >
        <p className="font-bold">Mapu nelze zobrazit</p>
        <p className="text-xs text-text-2">
          Prohlížeč nepodporuje WebGL 2. Seznamy a výsledky v panelu fungují dál.
        </p>
      </div>
    );
  if (!network || (!base && !baseError))
    return (
      <p
        role="status"
        data-testid="loading-state"
        className="absolute top-6 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-lg bg-white px-3.5 py-2.5 text-xs text-text-2 shadow-float"
      >
        <HourglassIcon aria-hidden className="size-4" />
        Načítáme modelovou dopravu · {formatDateWithWeekday(date)} · {formatHour(hour)}
      </p>
    );
  if (baseError)
    return (
      <p
        role="alert"
        className="absolute top-6 left-1/2 z-10 -translate-x-1/2 rounded-lg border border-status-rejected bg-white px-3.5 py-2.5 text-xs shadow-float"
      >
        Modelovou dopravu se nepodařilo načíst. Zkuste stránku obnovit.
      </p>
    );
  if (basemapOff && !dismissed)
    return (
      <div
        role="status"
        data-testid="basemap-error"
        className="absolute top-[84px] left-1/2 z-10 flex w-[560px] max-w-[calc(100%-32px)] -translate-x-1/2 items-start gap-3 rounded-lg border border-status-pending bg-white px-4 py-3 shadow-float"
      >
        <MapIcon aria-hidden className="mt-0.5 size-5 shrink-0" />
        <div className="flex flex-1 flex-col gap-1">
          <p className="text-sm font-bold">Podkladovou mapu se nepodařilo načíst.</p>
          <p className="text-xs text-text-2">
            Údaje o dopravě se zobrazují dál na prostém pozadí. Názvy ulic jsou v kartě úseku a v
            seznamech.
          </p>
        </div>
        <button
          type="button"
          className="h-11 px-2 text-sm font-bold text-link"
          onClick={() => location.reload()}
        >
          Zkusit znovu
        </button>
        <button
          type="button"
          className="sr-only focus:not-sr-only"
          onClick={() => setDismissed(true)}
        >
          Zavřít
        </button>
      </div>
    );
  if (result.changeMissing)
    return (
      <p
        role="status"
        data-testid="change-missing"
        className="absolute top-[84px] left-1/2 z-10 w-[480px] max-w-[calc(100%-32px)] -translate-x-1/2 rounded-lg border border-status-pending bg-white px-3.5 py-2.5 text-xs shadow-float"
      >
        <span className="font-bold">{CHANGE_MISSING[result.changeMissing]}</span>{" "}
        {result.run
          ? "Mapa ukazuje celkový provoz s uzavírkou, ne změnu."
          : "Mapa ukazuje provoz bez uzavírky, ne změnu."}
      </p>
    );
  return null;
}

const CHANGE_MISSING = {
  pending: "Změna pro tento den se ještě počítá.",
  "not-computed": "Změna pro tento den není spočítaná.",
  unavailable: "Pro tento den nejsou podklady modelu.",
} as const;
