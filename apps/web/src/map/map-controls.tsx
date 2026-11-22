import { useStageMap } from "@uzavirky/map";
import { MinusIcon, PlusIcon } from "lucide-react";
import { Button } from "#components/ui/button";
import { ButtonGroup } from "#components/ui/button-group";
import { cn } from "#lib/utils";

/** Zoom buttons (design "Ovládání mapy"); 2D/3D and buildings follow with D-17. */
export function MapControls({ className }: { className?: string }) {
  const map = useStageMap();
  return (
    <ButtonGroup
      orientation="vertical"
      aria-label="Ovládání mapy"
      className={cn("rounded-lg bg-white shadow-float", className)}
    >
      <Button
        variant="ghost"
        size="icon"
        aria-label="Přiblížit"
        disabled={!map}
        onClick={() => map?.zoomIn()}
      >
        <PlusIcon aria-hidden className="size-5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Oddálit"
        disabled={!map}
        onClick={() => map?.zoomOut()}
      >
        <MinusIcon aria-hidden className="size-5" />
      </Button>
    </ButtonGroup>
  );
}
