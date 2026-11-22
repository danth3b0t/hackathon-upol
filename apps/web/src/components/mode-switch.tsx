import { ActivityIcon, CalendarRangeIcon } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "#components/ui/toggle-group";
import { cn } from "#lib/utils";
import { useAppSearch, useSetSearch } from "#lib/search";

const MODES = [
  { value: "doprava", label: "Doprava", Icon: ActivityIcon },
  { value: "planovane", label: "Plánované uzavírky", Icon: CalendarRangeIcon },
] as const;

/** Map mode switch: floating pill on desktop, row of chips on the phone (design "Přepínač režimu mapy"). */
export function ModeSwitch({ phone = false, className }: { phone?: boolean; className?: string }) {
  const { mode } = useAppSearch();
  const set = useSetSearch();
  return (
    <ToggleGroup
      aria-label="Režim mapy"
      value={[mode]}
      onValueChange={(v) => v[0] && set({ mode: v[0] as (typeof MODES)[number]["value"] })}
      spacing={phone ? 2 : 1}
      className={cn(
        phone ? "max-w-full overflow-x-auto px-4 py-1" : "rounded-lg bg-white p-1 shadow-float",
        className,
      )}
    >
      {MODES.map(({ value, label, Icon }) => (
        <ToggleGroupItem
          key={value}
          value={value}
          className={cn(
            "gap-2 px-3.5 text-foreground hover:bg-surface-tint data-[pressed]:bg-foreground data-[pressed]:font-bold data-[pressed]:text-white [&_svg]:text-text-2 data-[pressed]:[&_svg]:text-white",
            phone ? "rounded-full bg-white shadow-float" : "rounded-md",
          )}
        >
          <Icon aria-hidden />
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
