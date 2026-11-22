import { InfoIcon } from "lucide-react";
import type { Closure } from "#lib/api";

/**
 * Sections of several known road owners are routed to Statutární město Olomouc as a fallback; the API flags it with
 * multi_owner. Read defensively until the generated client carries the field.
 */
const isMultiOwner = (c: Closure) =>
  (c as Closure & { multi_owner?: boolean }).multi_owner === true;

/** Neutral note next to the reviewer (no warning colour: the closure can still be shared). */
export function MultiOwnerNote({ closure }: { closure: Closure }) {
  if (!isMultiOwner(closure)) return null;
  return (
    <p data-testid="multi-owner-note" className="flex gap-2 text-xs text-text-2">
      <InfoIcon aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      Úseky patří více vlastníkům
    </p>
  );
}
