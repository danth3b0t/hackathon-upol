import type { ReactNode } from "react";
import { DatePicker, HourCard, HourStepper } from "#components/hour-card";
import { MapArea } from "#components/map-area";
import { ModeSwitch } from "#components/mode-switch";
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
import { FloatingSegmentCard } from "./map/segment-card";
import { PlanPanel } from "./plan/plan-panel";
import { PeriodCard } from "./planner/period-card";

function PlanTab() {
  return <PlanPanel />;
}

const TAB_CONTENT: Record<Tab, ReactNode> = {
  plan: <PlanTab />,
  uzavirky: <p className="text-sm text-text-2">Moje uzavírky</p>,
  podklady: <p className="text-sm text-text-2">Podklady modelu</p>,
};

function DesktopLayout() {
  const { mode, seg } = useAppSearch();
  const result = useResultView();
  return (
    <>
      <MapArea>
        <FloatingSegmentCard />
        <MapNotices />
        <MapLegend
          mode={mode === "planovane" ? "planned" : result.mode}
          present={{
            draft: seg.length > 0,
            planned: !result.active,
            detours: result.routes.length > 0,
          }}
          className="absolute bottom-[172px] left-4"
        />
        <MapControls className="absolute bottom-12 left-4" />
      </MapArea>
      <ModeSwitch className="absolute top-4 left-4" />
      {mode === "planovane" ? (
        <PeriodCard className="absolute top-[84px] left-4 xl:left-[200px]" />
      ) : (
        <HourCard className="absolute bottom-4 left-[288px] xl:left-[440px]" />
      )}
      <DesktopPanel content={TAB_CONTENT} />
    </>
  );
}

function PhoneLayout() {
  const [snap, setSnap] = usePhoneSnap();
  const { mode } = useAppSearch();
  return (
    <>
      <MapArea>
        <MapNotices />
      </MapArea>
      <ModeSwitch phone className="absolute inset-x-0 top-3" />
      <h1 id="app-title" className="sr-only">
        Plánovač uzavírek · Olomouc
      </h1>
      <PhoneSheet
        title={mode === "planovane" ? "Uzavírky v období" : "Provoz"}
        snap={snap}
        onSnap={setSnap}
      >
        {snap === "120px" ? (
          <HourStepper />
        ) : (
          <div className="flex flex-col gap-4">
            <DatePicker />
            {TAB_CONTENT.plan}
          </div>
        )}
      </PhoneSheet>
    </>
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
