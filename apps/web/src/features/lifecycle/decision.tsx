import { type DecisionOut, decideClosure } from "@uzavirky/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckIcon, ClipboardCheckIcon, XIcon } from "lucide-react";
import { useId, useState } from "react";
import { StatusBadge } from "#components/status-badge";
import { Button } from "#components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel, FieldTitle } from "#components/ui/field";
import { Input } from "#components/ui/input";
import { RadioGroup, RadioGroupItem } from "#components/ui/radio-group";
import { Textarea } from "#components/ui/textarea";
import { toast } from "#components/ui/toast";
import { ApiError, type Closure, unwrap, useSession } from "#lib/api";
import { formatDate } from "#lib/format";
import { cn } from "#lib/utils";
import { provenance } from "./lifecycle";

type Result = DecisionOut["result"];
const RESULT_LABEL: Record<Result, string> = { approved: "Schváleno", rejected: "Zamítnuto" };

function useDecide(closure: Closure, onDone: (c: Closure) => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      result: Result;
      reference: string | null;
      comment: string | null;
      decided_on?: string | null;
    }) => unwrap<Closure>(decideClosure(closure.id, body)),
    onSuccess: async (c) => {
      qc.setQueryData(["/api/closures", closure.id], c);
      toast.add({ title: "Rozhodnutí je zaznamenáno", type: "success", priority: "low" });
      onDone(c);
      await qc.invalidateQueries({ queryKey: ["/api/closures"] });
    },
    onError: async (e) => {
      // 409: someone recorded a decision first, so show the recorded one (D-11b).
      if (e instanceof ApiError && e.status === 409)
        await qc.invalidateQueries({ queryKey: ["/api/closures"] });
    },
  });
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : "zkuste to znovu");
const footer = "mx-0 mb-0 border-0 bg-transparent p-0";

/** Reviewer (D-10): optional č. j. and comment, then one click Schváleno / Zamítnuto and a confirmation. */
export function ReviewerDecision({ closure }: { closure: Closure }) {
  const session = useSession();
  const [reference, setReference] = useState("");
  const [comment, setComment] = useState("");
  const [confirm, setConfirm] = useState<Result | null>(null);
  const ids = { ref: useId(), comment: useId(), title: useId() };
  const decide = useDecide(closure, () => setConfirm(null));
  const org = session.data?.user?.org;
  const today = session.data?.today;
  return (
    <section
      aria-labelledby={ids.title}
      data-testid="decision-card"
      className="flex flex-col gap-3 rounded-lg border border-divider p-3"
    >
      <h3 id={ids.title} className="text-sm font-bold">
        Zaznamenat rozhodnutí (nepovinné)
      </h3>
      <p className="text-xs text-text-2">
        Rozhodnutí vydáváte mimo aplikaci. Tady ho jen zaznamenáte, aby ho žadatel viděl.
      </p>
      <Field>
        <FieldLabel htmlFor={ids.ref}>Č. j. rozhodnutí (nepovinné)</FieldLabel>
        <Input
          id={ids.ref}
          value={reference}
          maxLength={100}
          onChange={(e) => setReference(e.target.value)}
          placeholder="např. MMOL/OD/1234/2027"
          className="h-11"
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={ids.comment}>Komentář pro žadatele (nepovinné)</FieldLabel>
        <Textarea
          id={ids.comment}
          value={comment}
          maxLength={2000}
          onChange={(e) => setComment(e.target.value)}
          rows={2}
        />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          data-testid="decide-approve"
          onClick={() => setConfirm("approved")}
        >
          <CheckIcon aria-hidden />
          Schváleno
        </Button>
        <Button
          variant="secondary"
          data-testid="decide-reject"
          onClick={() => setConfirm("rejected")}
        >
          <XIcon aria-hidden />
          Zamítnuto
        </Button>
      </div>
      <Dialog
        open={confirm != null}
        onOpenChange={(o) => !o && !decide.isPending && setConfirm(null)}
      >
        <DialogContent
          showCloseButton={false}
          data-testid="decision-dialog"
          className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[500px]"
        >
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">
              Zaznamenat rozhodnutí: {confirm && RESULT_LABEL[confirm]}
            </DialogTitle>
            <DialogDescription className="text-text-2">
              {closure.title}
              {closure.ref_no && ` · ${closure.ref_no}`} · žadatel {closure.applicant.org.name}
              <span className="mt-1 block">Rozhodnutí uvidí žadatel a už ho nepůjde změnit.</span>
            </DialogDescription>
          </DialogHeader>
          <dl className="flex flex-col gap-1 rounded-lg bg-surface-subtle p-3 text-sm">
            {reference.trim() && (
              <div className="flex gap-2">
                <dt className="text-text-2">Č. j. rozhodnutí</dt>
                <dd className="font-bold">{reference.trim()}</dd>
              </div>
            )}
            {comment.trim() && (
              <div className="flex flex-col">
                <dt className="text-text-2">Komentář</dt>
                <dd>„{comment.trim()}“</dd>
              </div>
            )}
            {org && today && (
              <div className="flex flex-col">
                <dt className="text-text-2">Původ záznamu</dt>
                <dd>{`Zaznamenal posuzovatel · ${org.name} · ${formatDate(today)}`}</dd>
              </div>
            )}
          </dl>
          {decide.isError && (
            <p role="alert" className="text-sm text-status-rejected">
              {decide.error instanceof ApiError && decide.error.status === 409
                ? "Rozhodnutí už mezitím zaznamenal někdo jiný. Zobrazujeme zaznamenané údaje."
                : `Rozhodnutí se nepodařilo uložit: ${errorText(decide.error)}.`}
            </p>
          )}
          <DialogFooter className={footer}>
            <Button
              variant="secondary"
              disabled={decide.isPending}
              onClick={() => setConfirm(null)}
            >
              Zrušit
            </Button>
            <Button
              data-testid="decision-confirm"
              disabled={decide.isPending}
              onClick={() =>
                confirm &&
                decide.mutate({
                  result: confirm,
                  reference: reference.trim() || null,
                  comment: comment.trim() || null,
                })
              }
            >
              {decide.isPending
                ? "Ukládá se…"
                : `Potvrdit – ${confirm ? RESULT_LABEL[confirm] : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** Applicant (D-11): records the official decision with its č. j.; if it is already recorded, D-11b. */
export function ApplicantDecision({ closure }: { closure: Closure }) {
  const session = useSession();
  const today = session.data?.today;
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [date, setDate] = useState("");
  const [reference, setReference] = useState("");
  const [comment, setComment] = useState("");
  const [tried, setTried] = useState(false);
  const ids = { result: useId(), date: useId(), ref: useId(), refHelp: useId(), comment: useId() };
  const decide = useDecide(closure, () => setOpen(false));
  const errors = {
    result: !result ? "Vyberte výsledek rozhodnutí." : null,
    date: !date
      ? "Vyplňte datum rozhodnutí."
      : today && date > today
        ? "Datum rozhodnutí nemůže být v budoucnosti."
        : null,
    reference: !reference.trim() ? "Vyplňte č. j. rozhodnutí." : null,
  };
  const valid = !errors.result && !errors.date && !errors.reference;
  // 409 → the closure now carries the decision recorded by someone else.
  const recorded = closure.decision;
  const submit = () => {
    setTried(true);
    if (!valid || !result) return;
    decide.mutate({
      result,
      decided_on: date,
      reference: reference.trim(),
      comment: comment.trim() || null,
    });
  };
  return (
    <>
      {/* Mounted after a decision too, so a 409 can switch the open dialog to D-11b. */}
      {!recorded && (
        <Button variant="secondary" data-testid="record-decision" onClick={() => setOpen(true)}>
          <ClipboardCheckIcon aria-hidden />
          Zaznamenat rozhodnutí
        </Button>
      )}
      <Dialog open={open} onOpenChange={(o) => !decide.isPending && setOpen(o)}>
        <DialogContent
          showCloseButton={false}
          data-testid="decision-dialog"
          className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[500px]"
        >
          {recorded ? (
            <DecisionAlreadyRecorded closure={closure} onClose={() => setOpen(false)} />
          ) : (
            <form
              noValidate
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <DialogHeader>
                <DialogTitle className="text-sm font-bold">Zaznamenat rozhodnutí</DialogTitle>
                <DialogDescription className="text-text-2">
                  {closure.title}
                  {closure.ref_no && ` · ${closure.ref_no}`}
                  {closure.reviewer && ` · posuzovatel ${closure.reviewer.name}`}
                </DialogDescription>
              </DialogHeader>
              <Field data-invalid={tried && !!errors.result}>
                <FieldTitle id={ids.result}>Výsledek rozhodnutí *</FieldTitle>
                <RadioGroup
                  aria-labelledby={ids.result}
                  aria-invalid={tried && !!errors.result}
                  value={result}
                  onValueChange={(v) => setResult(v as Result)}
                  className="grid-cols-2"
                >
                  {(["approved", "rejected"] as const).map((v) => (
                    <FieldLabel
                      key={v}
                      className="flex h-11 w-full cursor-pointer items-center gap-2 rounded-lg border border-border-strong px-3 has-data-checked:border-foreground"
                    >
                      <RadioGroupItem value={v} />
                      {RESULT_LABEL[v]}
                    </FieldLabel>
                  ))}
                </RadioGroup>
                {tried && errors.result && <FieldError>{errors.result}</FieldError>}
              </Field>
              <Field data-invalid={tried && !!errors.date}>
                <FieldLabel htmlFor={ids.date}>Datum rozhodnutí *</FieldLabel>
                <Input
                  id={ids.date}
                  type="date"
                  max={today}
                  value={date}
                  aria-invalid={tried && !!errors.date}
                  onChange={(e) => setDate(e.target.value)}
                  className="h-11"
                />
                {tried && errors.date && <FieldError>{errors.date}</FieldError>}
              </Field>
              <Field data-invalid={tried && !!errors.reference}>
                <FieldLabel htmlFor={ids.ref}>Č. j. rozhodnutí *</FieldLabel>
                <Input
                  id={ids.ref}
                  value={reference}
                  maxLength={100}
                  aria-invalid={tried && !!errors.reference}
                  aria-describedby={ids.refHelp}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="např. MMOL/OD/1234/2027"
                  className="h-11"
                />
                <FieldDescription id={ids.refHelp} className="text-xs text-text-2">
                  povinné · z oficiální odpovědi
                </FieldDescription>
                {tried && errors.reference && <FieldError>{errors.reference}</FieldError>}
              </Field>
              <Field>
                <FieldLabel htmlFor={ids.comment}>Poznámka (nepovinné)</FieldLabel>
                <Textarea
                  id={ids.comment}
                  value={comment}
                  maxLength={2000}
                  onChange={(e) => setComment(e.target.value)}
                  rows={2}
                />
              </Field>
              <div className="flex flex-col gap-1 rounded-lg bg-surface-subtle p-3 text-sm">
                <span className="text-text-2">Po uložení se u rozhodnutí zobrazí</span>
                <span data-testid="decision-preview">
                  {provenance({
                    recorded_by: { role: "applicant", org: closure.applicant.org, name: null },
                    reference: reference.trim() || "…",
                    decided_on: date || today || closure.date_from,
                  })}
                </span>
              </div>
              {decide.isError &&
                !(decide.error instanceof ApiError && decide.error.status === 409) && (
                  <p role="alert" className="text-sm text-status-rejected">
                    Rozhodnutí se nepodařilo uložit: {errorText(decide.error)}.
                  </p>
                )}
              <DialogFooter className={footer}>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={decide.isPending}
                  onClick={() => setOpen(false)}
                >
                  Zrušit
                </Button>
                <Button type="submit" disabled={decide.isPending}>
                  {decide.isPending ? "Ukládá se…" : "Uložit rozhodnutí"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** D-11b: the decision was recorded first by someone else; read-only. */
function DecisionAlreadyRecorded({ closure, onClose }: { closure: Closure; onClose: () => void }) {
  const d = closure.decision!;
  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle className="text-sm font-bold">Rozhodnutí již zaznamenáno</DialogTitle>
        <DialogDescription className="text-text-2">
          {closure.title}
          {closure.ref_no && ` · ${closure.ref_no}`}
          {closure.reviewer && ` · posuzovatel ${closure.reviewer.name}`}
        </DialogDescription>
      </DialogHeader>
      <p className="text-sm">
        {d.recorded_by.role === "reviewer"
          ? "Rozhodnutí už zaznamenal posuzovatel. Údaje jsou jen pro čtení."
          : "Rozhodnutí už bylo zaznamenáno. Údaje jsou jen pro čtení."}
      </p>
      <DecisionRecord decision={d} />
      <DialogFooter className={footer}>
        <Button variant="secondary" autoFocus onClick={onClose}>
          Zavřít
        </Button>
      </DialogFooter>
    </div>
  );
}

/** Read-only recorded decision with its provenance (D-11b, D-12). */
export function DecisionRecord({
  decision: d,
  className,
}: {
  decision: DecisionOut;
  className?: string;
}) {
  const by = d.recorded_by.role === "reviewer" ? "posuzovatele" : "žadatele";
  return (
    <dl
      data-testid="decision-record"
      data-recorded-by={d.recorded_by.role}
      className={cn("grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm", className)}
    >
      <dt className="text-text-2">Výsledek</dt>
      <dd>
        <StatusBadge status={d.result} />
      </dd>
      <dt className="text-text-2">Datum rozhodnutí</dt>
      <dd>{formatDate(d.decided_on)}</dd>
      {d.reference && (
        <>
          <dt className="text-text-2">Č. j. rozhodnutí</dt>
          <dd className="font-bold">{d.reference}</dd>
        </>
      )}
      {d.comment && (
        <>
          <dt className="text-text-2">Komentář {by}</dt>
          <dd>„{d.comment}“</dd>
        </>
      )}
      <dt className="text-text-2">Původ záznamu</dt>
      <dd data-testid="decision-provenance">{provenance(d)}</dd>
    </dl>
  );
}
