import type { ReactNode } from "react";
import { DatePicker, HourCard, HourStepper } from "#components/hour-card";
import { MapArea } from "#components/map-area";
import { ModeSwitch } from "#components/mode-switch";
import { useJobLock } from "./plan/jobs";
import { CancelJob } from "./plan/step-impact";
import { ProfileButton } from "#components/profile-button";
import { DesktopPanel, type Tab } from "#components/panel";
import { PhoneSheet, usePhoneSnap } from "#components/phone-sheet";
import { Toaster } from "#components/ui/toast";
import { TooltipProvider } from "#components/ui/tooltip";
import { useIsPhone } from "#lib/media";
import { useAppSearch } from "#lib/search";
import { MapLegend } from "./map/legend";
import { MapControls } from "./map/map-controls";
import { MapDataProvider } from "./map/map-data";
import { MapNotices } from "./map/map-notices";
import { useResultView } from "./map/result-view";
import { FloatingSegmentCard, SegmentCardBody } from "./map/segment-card";
import {
  DETOUR_CATEGORIES,
  type DetourRoute,
  detoursLegend,
  type SegmentCard,
  useMapCard,
} from "@uzavirky/map";
import { useEffect } from "react";
import { ClosuresTab } from "./features/lifecycle/closures-tab";
import { useDetailSections } from "./features/lifecycle/map-focus";
import { PhoneClosures, PhoneClosuresEntry } from "./features/lifecycle/phone-closures";
import { PlanPanel } from "./plan/plan-panel";
import { PodkladyPanel } from "./podklady/podklady-panel";
import { PeriodCard } from "./planner/period-card";

function PlanTab() {
  return <PlanPanel />;
}

const TAB_CONTENT: Record<Tab, ReactNode> = {
  plan: <PlanTab />,
  uzavirky: <ClosuresTab />,
  podklady: <PodkladyPanel />,
};

function DesktopLayout() {
  const { mode, seg } = useAppSearch();
  const result = useResultView();
  const detailSections = useDetailSections();
  return (
    <>
      <MapArea>
        <FloatingSegmentCard />
        <MapNotices />
        <MapLegend
          legend={result.detoursOnly ? objizdkyLegend(result.routes) : undefined}
          mode={mode === "planovane" ? "planned" : result.mode}
          present={{
            draft: seg.length > 0 || detailSections != null,
            planned: !result.active,
            detours: result.routes.length > 0,
          }}
          // Below xl the hour card (taller with the day strip) takes the bottom left; the legend goes top left.
          className={
            mode === "planovane"
              ? "absolute bottom-[36px] left-[4.75rem] xl:bottom-[172px] xl:left-4"
              : "absolute top-[5.25rem] left-4 xl:top-auto xl:bottom-[172px]"
          }
        />
        <MapControls className="absolute bottom-12 left-4" />
      </MapArea>
      <ModeSwitch className="absolute top-4 left-4" />
      {mode === "planovane" ? (
        <PeriodCard className="absolute top-[5.25rem] left-4 xl:left-[200px]" />
      ) : (
        // Left of the panel also at 1024 px: next to the zoom buttons, clear of the legend above.
        <HourCard className="absolute bottom-10 left-[4.75rem] max-w-[calc(100vw-412px-5.75rem)] xl:bottom-4 xl:left-[440px]" />
      )}
      <DesktopPanel content={TAB_CONTENT} />
    </>
  );
}

function PhoneLayout() {
  const { mode, seg, step, tab, detail } = useAppSearch();
  const [snap, setSnap] = usePhoneSnap();
  const closures = tab === "uzavirky";
  const card = useMapCard<SegmentCard>();
  const result = useResultView();
  const { locked } = useJobLock();
  const title = closures
    ? detail != null
      ? "Detail uzavírky"
      : "Uzavírky"
    : mode === "planovane"
      ? "Uzavírky v období"
      : card?.pinned && card.card?.kind === "segment"
        ? "Úsek ulice · klepnutím vybráno"
        : seg.length === 0
          ? "Provoz"
          : step === 3 && !result.active
            ? "Návrh uzavírky"
            : step === 3
              ? "Dopad uzavírky · modelový odhad"
              : "Návrh uzavírky";
  // A tapped section opens the sheet at half; the map stays usable.
  const pinned = card?.pinned ? card.lngLat.toString() : null;
  useEffect(() => {
    if (pinned && snap === "120px") setSnap("420px");
  }, [pinned, snap, setSnap]);
  // Lists and the closure detail (P-10) need the full sheet.
  useEffect(() => {
    if (closures) setSnap("780px");
  }, [closures, detail, setSnap]);
  return (
    <>
      <MapArea>
        <MapNotices />
      </MapArea>
      {/* Persistent phone chrome: map modes + sign-in/profile, always above the sheet. */}
      <div className="absolute inset-x-0 top-3 flex items-center gap-2 pr-3">
        <ModeSwitch phone className="min-w-0 flex-1" />
        <div className="shrink-0 rounded-full bg-white shadow-float">
          <ProfileButton />
        </div>
      </div>
      <h1 id="app-title" className="sr-only">
        Plánovač uzavírek · Olomouc
      </h1>
      <PhoneSheet title={title} snap={snap} onSnap={setSnap}>
        {closures ? (
          <PhoneClosures />
        ) : snap === "120px" ? (
          locked ? (
            // D-06: "Zrušit" stays reachable at the peek height.
            <div className="flex items-center justify-between gap-2" data-testid="compute-peek">
              <span className="text-sm font-bold">Počítá se dopad…</span>
              <CancelJob />
            </div>
          ) : (
            <HourStepper />
          )
        ) : (
          <div className="flex flex-col gap-4">
            {card?.pinned && card.card?.kind === "segment" && (
              <div className="rounded-lg border border-divider p-3" data-testid="segment-card">
                <SegmentCardBody card={card.card} />
              </div>
            )}
            {mode !== "planovane" && (result.active ? <HourStepper /> : <DatePicker />)}
            <PlanPanel />
            {mode === "doprava" && seg.length === 0 && <PhoneClosuresEntry />}
            {mode === "doprava" && (
              <MapLegend
                legend={result.detoursOnly ? objizdkyLegend(result.routes) : undefined}
                mode={result.mode}
                present={{ draft: seg.length > 0, detours: result.routes.length > 0 }}
                className="w-full p-0 shadow-none"
              />
            )}
          </div>
        )}
      </PhoneSheet>
    </>
  );
}

/** Objížďky view legend: one numbered row per drawn route, like the map badges and the panel cards. */
function objizdkyLegend(routes: DetourRoute[]) {
  return detoursLegend(
    routes.map((r) => ({ route: r.route, label: DETOUR_CATEGORIES[r.route - 1]?.label ?? "" })),
    { draft: true },
  );
}

/** Full-screen map with floating controls; desktop panel on the right, bottom sheet on the phone. */
export function AppShell() {
  const phone = useIsPhone();
  return (
    <TooltipProvider>
      <Toaster>
        <div className="relative h-dvh w-full overflow-hidden">
          <a
            href="#panel"
            className="sr-only z-50 rounded-lg bg-white px-4 py-3 font-bold focus:not-sr-only focus:absolute focus:top-4 focus:right-4"
          >
            Přejít na panel
          </a>
          <MapDataProvider>{phone ? <PhoneLayout /> : <DesktopLayout />}</MapDataProvider>
        </div>
      </Toaster>
    </TooltipProvider>
  );
}
