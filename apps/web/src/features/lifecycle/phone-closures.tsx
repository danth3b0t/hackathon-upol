import { ArrowLeftIcon, ListChecksIcon } from "lucide-react";
import { Button } from "#components/ui/button";
import { DropdownMenuItem } from "#components/ui/dropdown-menu";
import { useAppSearch, useSetSearch } from "#lib/search";
import { ClosuresTab, useMyClosures } from "./closures-tab";
import { matchesFilter } from "./lifecycle";

function useClosuresLink() {
  const set = useSetSearch();
  const { role, q } = useMyClosures();
  const queue = (q.data?.items ?? []).filter((c) => matchesFilter(c, "pending")).length;
  const label = role === "reviewer" ? `K posouzení${q.data ? ` (${queue})` : ""}` : "Moje uzavírky";
  return { role, label, open: () => set({ tab: "uzavirky", detail: undefined }) };
}

/** Profile menu item (phone chrome has no tabs; on desktop it switches to the Uzavírky tab). */
export function ClosuresMenuItem() {
  const { role, label, open } = useClosuresLink();
  if (!role) return null;
  return (
    <DropdownMenuItem className="min-h-11 gap-2" onClick={open}>
      <ListChecksIcon aria-hidden />
      {label}
    </DropdownMenuItem>
  );
}

/** Shortcut in the phone sheet next to the street search. */
export function PhoneClosuresEntry() {
  const { role, label, open } = useClosuresLink();
  return (
    <div data-testid="phone-closures-entry">
      {role ? (
        <Button variant="secondary" className="w-full" onClick={open}>
          <ListChecksIcon aria-hidden />
          {label}
        </Button>
      ) : (
        <p className="text-xs text-text-2">
          Po přihlášení (ikona vpravo nahoře) uvidíte své uzavírky nebo uzavírky k posouzení.
        </p>
      )}
    </div>
  );
}

/** Sheet content for tab=uzavirky on the phone: the list, or the detail (P-10). */
export function PhoneClosures() {
  const set = useSetSearch();
  const { detail } = useAppSearch();
  return (
    <div className="flex flex-col gap-4">
      {/* The detail has its own back button to the list. */}
      {detail == null && (
        <Button
          variant="tertiary"
          className="self-start px-2"
          onClick={() => set({ tab: "plan", detail: undefined })}
        >
          <ArrowLeftIcon aria-hidden />
          Zpět na mapu
        </Button>
      )}
      <ClosuresTab />
    </div>
  );
}
