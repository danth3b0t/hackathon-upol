import {
  CalendarIcon,
  CheckIcon,
  FlagIcon,
  HourglassIcon,
  PencilIcon,
  PlayIcon,
  Undo2Icon,
  XIcon,
} from "lucide-react";
import { cn } from "#lib/utils";

const STATUS = {
  draft: { label: "Rozpracováno", Icon: PencilIcon, cls: "bg-status-draft-bg text-status-draft" },
  pending: {
    label: "Čeká na posouzení",
    Icon: HourglassIcon,
    cls: "bg-status-pending-bg text-status-pending",
  },
  approved: {
    label: "Schváleno",
    Icon: CheckIcon,
    cls: "bg-status-approved-bg text-status-approved",
  },
  rejected: { label: "Zamítnuto", Icon: XIcon, cls: "bg-status-rejected-bg text-status-rejected" },
  withdrawn: {
    label: "Stažena",
    Icon: Undo2Icon,
    cls: "bg-status-withdrawn-bg text-status-withdrawn",
  },
} as const;
export type Status = keyof typeof STATUS;
export const statusLabel = (s: Status) => STATUS[s].label;

/** Status badge (design "Stavový štítek"): colour + icon + text. */
export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const { label, Icon, cls } = STATUS[status];
  return (
    <span
      data-testid="status-badge"
      data-status={status}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-sm px-2 py-1 text-xs font-bold",
        cls,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {label}
    </span>
  );
}

const TIME = {
  planned: { label: "Plánovaná", Icon: CalendarIcon },
  active: { label: "Probíhá", Icon: PlayIcon },
  ended: { label: "Ukončená", Icon: FlagIcon },
} as const;

/** Derived time label of approved closures (design "Časový štítek"). */
export function TimeBadge({ label }: { label: keyof typeof TIME }) {
  const { label: text, Icon } = TIME[label];
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-border-strong bg-white px-2 py-1 text-xs font-bold">
      <Icon aria-hidden className="size-3.5" />
      {text}
    </span>
  );
}
