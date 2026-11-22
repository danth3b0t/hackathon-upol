import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "#components/ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "#components/ui/drawer";

/** Design snap points: peek 120 px · half 420 px · full 780 px. */
export const SNAP_POINTS = ["120px", "420px", "780px"] as const;
export type Snap = (typeof SNAP_POINTS)[number];

/**
 * Non-modal bottom sheet that never closes (design "Spodní panel telefonu"); the map stays usable at every snap.
 * Base UI has no "not dismissible" prop yet (base-ui#4541), so open is controlled and close requests are ignored.
 */
export function PhoneSheet({
  title,
  snap,
  onSnap,
  children,
}: {
  title: ReactNode;
  snap: Snap;
  onSnap: (s: Snap) => void;
  children: ReactNode;
}) {
  const i = SNAP_POINTS.indexOf(snap);
  const full = i === SNAP_POINTS.length - 1;
  return (
    <Drawer
      open
      onOpenChange={() => {}}
      modal={false}
      disablePointerDismissal
      snapPoints={[...SNAP_POINTS]}
      snapPoint={snap}
      onSnapPointChange={(s) => s && onSnap(s as Snap)}
      showSwipeHandle
    >
      <DrawerContent
        data-testid="bottom-sheet"
        aria-label="Přetáhněte pro změnu velikosti"
        className="rounded-t-2xl border-divider bg-white shadow-float"
      >
        <div className="flex h-11 shrink-0 items-center justify-between px-4">
          <DrawerTitle className="text-sm font-bold">{title}</DrawerTitle>
          <Button
            variant="ghost"
            size="icon"
            aria-label={full ? "Zmenšit panel" : "Zvětšit panel"}
            onClick={() => onSnap(full ? SNAP_POINTS[0] : SNAP_POINTS[i + 1])}
          >
            {full ? <ChevronDownIcon aria-hidden /> : <ChevronUpIcon aria-hidden />}
          </Button>
        </div>
        {/* The sheet is full height and slid down to the snap; cap the scroll area to what is on screen. */}
        <div
          className="min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-4"
          style={{ maxHeight: `calc(${snap} - 64px)` }}
        >
          {children}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

export function usePhoneSnap(initial: Snap = SNAP_POINTS[0]) {
  return useState<Snap>(initial);
}
