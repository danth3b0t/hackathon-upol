import { type ImpactDay, submitClosure } from "@uzavirky/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheckIcon, FileTextIcon, LandmarkIcon, SaveIcon, SendIcon } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { StatusBadge, TimeBadge } from "#components/status-badge";
import { Button } from "#components/ui/button";
import { toast } from "#components/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "#components/ui/tooltip";
import { type Closure, unwrap } from "#lib/api";
import { formatDateRange, formatWindow } from "#lib/format";
import { useSetSearch } from "#lib/search";
import { formatDays, SHARE_BLOCK_TEXT, shareBlock } from "./lifecycle";
import { MultiOwnerNote } from "./reviewer-note";
import { WithdrawAction } from "./withdraw";

/** "3. 5. – 28. 5. 2027 · denně · 7:00–18:00" */
const termLine = (c: Closure) =>
  `${formatDateRange(c.date_from, c.date_to)} · ${formatDays(c.days)} · ${formatWindow(c.hour_from, c.hour_to)}`;

/**
 * Action area of the result step (D-07): share / keep the draft; after sharing, the D-08 receipt;
 * for anyone else a link to the closure detail.
 */
export function LifecycleActions({
  closure: c,
  days,
}: {
  closure: Closure | undefined;
  days: ImpactDay[] | undefined;
}) {
  if (!c) return null;
  if (c.status === "draft") return <DraftActions closure={c} days={days} />;
  if (c.status === "pending" && c.can.withdraw) return <Shared closure={c} />;
  return <StatusLink closure={c} />;
}

function DraftActions({ closure: c, days }: { closure: Closure; days: ImpactDay[] | undefined }) {
  const qc = useQueryClient();
  const set = useSetSearch();
  const reasonId = useId();
  const block = shareBlock(c, days);
  const submit = useMutation({
    mutationFn: () => unwrap<Closure>(submitClosure(c.id, {})),
    onSuccess: async (next) => {
      qc.setQueryData(["/api/closures", c.id], next);
      toast.add({ title: "Uzavírka je sdílena s posuzovatelem", type: "success", priority: "low" });
      await qc.invalidateQueries({ queryKey: ["/api/closures"] });
    },
  });
  return (
    <div className="flex flex-col gap-2" data-testid="draft-actions">
      <Button
        data-testid="submit-closure"
        disabled={!!block || submit.isPending}
        focusableWhenDisabled
        aria-describedby={block && block !== "not-draft" ? reasonId : undefined}
        onClick={() => submit.mutate()}
      >
        <SendIcon aria-hidden />
        {submit.isPending ? "Sdílí se…" : "Uložit a sdílet s posuzovatelem"}
      </Button>
      {block && block !== "not-draft" && (
        <p id={reasonId} className="text-xs text-text-2" data-testid="submit-blocked">
          {SHARE_BLOCK_TEXT[block]}
        </p>
      )}
      {c.reviewer && <p className="text-xs text-text-2">Posuzovatel: {c.reviewer.name}</p>}
      <MultiOwnerNote closure={c} />
      {submit.isError && (
        <p role="alert" className="text-sm text-status-rejected">
          Sdílení se nepodařilo:{" "}
          {submit.error instanceof Error ? submit.error.message : "zkuste to znovu"}.
        </p>
      )}
      <Button
        variant="secondary"
        data-testid="save-draft"
        onClick={() => {
          // The draft is stored on the server since "Spočítat dopad"; this confirms it and opens the list.
          toast.add({
            title: "Návrh je uložen",
            description: "Najdete ho v záložce Uzavírky mezi rozpracovanými.",
            type: "success",
            priority: "low",
          });
          set({ tab: "uzavirky", detail: undefined });
        }}
      >
        <SaveIcon aria-hidden />
        Uložit rozpracované
      </Button>
    </div>
  );
}

/** D-08 "Sdíleno · Čeká na posouzení": receipt for the applicant. */
const RECORD_LATER = "Rozhodnutí lze zaznamenat, až obdržíte oficiální odpověď posuzovatele.";

function Shared({ closure: c }: { closure: Closure }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const helpId = useId();
  const set = useSetSearch();
  useEffect(() => {
    // Right after sharing the submit button is gone; keep keyboard focus in the panel.
    if (document.activeElement === document.body) heading.current?.focus();
  }, []);
  return (
    <section
      aria-labelledby={`${helpId}-h`}
      data-testid="shared-confirmation"
      className="flex flex-col gap-3 rounded-lg border border-divider bg-white p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          ref={heading}
          id={`${helpId}-h`}
          tabIndex={-1}
          className="text-sm font-bold outline-none"
        >
          Sdíleno s posuzovatelem
        </h3>
        <StatusBadge status="pending" />
      </div>
      <div className="flex flex-col gap-0.5 text-sm">
        <p className="font-bold">{c.title}</p>
        <p className="text-xs text-text-2">{termLine(c)}</p>
      </div>
      {c.ref_no && (
        <p className="text-sm">
          Číslo žádosti{" "}
          <span className="font-bold" data-testid="ref-no">
            {c.ref_no}
          </span>
        </p>
      )}
      {c.reviewer && (
        <p className="flex gap-2 text-sm">
          <LandmarkIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
          Posuzovatel: {c.reviewer.name}
        </p>
      )}
      <MultiOwnerNote closure={c} />
      <p className="flex gap-2 rounded-lg bg-surface-subtle p-3 text-sm">
        <FileTextIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
        Podklady zašlete posuzovateli datovou schránkou nebo e-mailem.
      </p>
      <Tooltip>
        <TooltipTrigger
          render={<Button disabled focusableWhenDisabled aria-describedby={helpId} />}
        >
          <ClipboardCheckIcon aria-hidden />
          Zaznamenat rozhodnutí
        </TooltipTrigger>
        <TooltipContent>{RECORD_LATER}</TooltipContent>
      </Tooltip>
      <span id={helpId} className="sr-only">
        {RECORD_LATER}
      </span>
      <Button variant="tertiary" onClick={() => set({ tab: "uzavirky", detail: c.id })}>
        Zobrazit detail uzavírky
      </Button>
      <WithdrawAction closure={c} />
    </section>
  );
}

/** Non-draft closures seen by the reviewer, the public or the applicant after a decision. */
function StatusLink({ closure: c }: { closure: Closure }) {
  const set = useSetSearch();
  return (
    <div className="flex flex-col gap-2" data-testid="closure-status">
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <StatusBadge status={c.status} />
        {c.time_label && <TimeBadge label={c.time_label} />}
        {c.ref_no && <span className="text-xs text-text-2">{c.ref_no}</span>}
      </p>
      {(c.can.decide || c.can.withdraw || c.decision) && (
        <Button
          variant={c.can.decide ? "default" : "secondary"}
          onClick={() => set({ tab: "uzavirky", detail: c.id })}
        >
          {c.can.decide ? "Posoudit uzavírku" : "Zobrazit detail uzavírky"}
        </Button>
      )}
    </div>
  );
}
