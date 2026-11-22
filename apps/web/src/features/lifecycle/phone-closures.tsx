import { ArrowLeftIcon, ListChecksIcon } from "lucide-react";
import { ProfileButton } from "#components/profile-button";
import { Button } from "#components/ui/button";
import { useAppSearch, useSetSearch } from "#lib/search";
import { ClosuresTab, useMyClosures } from "./closures-tab";
import { matchesFilter } from "./lifecycle";

/** Phone sheet (no tabs there): sign-in and the way to Moje uzavírky / K posouzení. */
export function PhoneClosuresEntry() {
  const set = useSetSearch();
  const { role, q } = useMyClosures();
  const queue = (q.data?.items ?? []).filter((c) => matchesFilter(c, "pending")).length;
  return (
    <div className="flex items-center gap-2" data-testid="phone-closures-entry">
      <ProfileButton />
      {!role && (
        <p className="text-xs text-text-2">
          Přihlaste se a uvidíte své uzavírky nebo uzavírky k posouzení.
        </p>
      )}
      {role && (
        <Button
          variant="secondary"
          className="flex-1"
          onClick={() => set({ tab: "uzavirky", detail: undefined })}
        >
          <ListChecksIcon aria-hidden />
          {role === "reviewer" ? `K posouzení${q.data ? ` (${queue})` : ""}` : "Moje uzavírky"}
        </Button>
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
