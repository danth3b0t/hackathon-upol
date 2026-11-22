import { zodResolver } from "@hookform/resolvers/zod";
import {
  createClosure,
  updateClosure,
  startImpactJob,
  type Closure,
  type ImpactJob,
} from "@uzavirky/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { CalculatorIcon, CalendarIcon, TimerIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { cs } from "react-day-picker/locale";
import { z } from "zod";
import { Alert, AlertDescription, AlertTitle } from "#components/ui/alert";
import { Button } from "#components/ui/button";
import { Calendar } from "#components/ui/calendar";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "#components/ui/field";
import { Input } from "#components/ui/input";
import { NativeSelect, NativeSelectOption } from "#components/ui/native-select";
import { Popover, PopoverContent, PopoverTrigger } from "#components/ui/popover";
import { ToggleGroup, ToggleGroupItem } from "#components/ui/toggle-group";
import { ApiError, unwrap, useClosure, useSession } from "#lib/api";
import { addDays, dateToIso, isoToDate } from "#lib/dates";
import { formatDateRange, formatHour } from "#lib/format";
import { formatLength } from "#lib/geo";
import { useAppSearch, useSetSearch } from "#lib/search";
import { ConflictBanner } from "./conflict-banner";
import { getTermDraft, sameEdges, sameTerm, setTermDraft } from "./draft-state";
import { rememberJob } from "./jobs";
import { useSelection } from "./selection";

const DAYS = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"] as const;

const schema = z
  .object({
    title: z.string().trim().min(1, "Vyplňte název práce.").max(200, "Název je příliš dlouhý."),
    from: z.iso.date(),
    to: z.iso.date(),
    days: z.array(z.number().int().min(1).max(7)).min(1, "Vyberte alespoň jeden den."),
    hourFrom: z.number().int().min(0).max(23),
    hourTo: z.number().int().min(1).max(24),
  })
  .refine((v) => v.to >= v.from, { path: ["to"], message: "Konec termínu je před začátkem." })
  .refine((v) => v.hourTo > v.hourFrom, {
    path: ["hourTo"],
    message: "Konec okna musí být po začátku.",
  });
type Form = z.infer<typeof schema>;

function defaults(closure: Closure | undefined, date: string, street: string | undefined): Form {
  if (closure)
    return {
      title: closure.title,
      from: closure.date_from,
      to: closure.date_to,
      days: closure.days.length ? closure.days : [1, 2, 3, 4, 5, 6, 7],
      hourFrom: closure.hour_from,
      hourTo: closure.hour_to,
    };
  return {
    title: street ? `Uzavírka – ${street}` : "",
    from: date,
    to: addDays(date, 25),
    days: [1, 2, 3, 4, 5, 6, 7],
    hourFrom: 7,
    hourTo: 18,
  };
}

/** Step 2 "Termín" (design D-05); "Spočítat dopad" saves the draft and starts the impact job. */
export function StepTerm() {
  const { closure: closureParam, date } = useAppSearch();
  const closureId = closureParam ? Number(closureParam) : undefined;
  const existing = useClosure(closureId);
  if (closureId != null && existing.isLoading)
    return <p className="text-sm text-text-2">Načítáme návrh…</p>;
  return <TermForm key={existing.data?.id ?? "new"} closure={existing.data} date={date} />;
}

function TermForm({ closure, date }: { closure: Closure | undefined; date: string }) {
  const set = useSetSearch();
  const qc = useQueryClient();
  const session = useSession();
  const { sections, edges, totalM, reviewer } = useSelection();
  const owner = closure ? String(closure.id) : "new";
  const [error, setError] = useState<{ kind: "save" | "start"; detail: string | null } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const form = useForm<Form>({
    resolver: zodResolver(schema),
    // Unsaved edits survive leaving the step (the form unmounts).
    defaultValues: getTermDraft(owner) ?? defaults(closure, date, sections[0]?.street),
  });
  const values = useWatch({ control: form.control }) as Form;
  useEffect(() => {
    if (form.formState.isDirty) setTermDraft(owner, values);
  }, [owner, values, form.formState.isDirty]);
  const [from, to] = useWatch({ control: form.control, name: ["from", "to"] });
  const signedIn = !!session.data?.user;
  const streets = [...new Set(sections.map((s) => s.street))].join(", ");

  // Save first; once the draft exists only the failed step is retried (never a second create).
  const submit = form.handleSubmit(async (v) => {
    setError(null);
    setBusy(true);
    let saved: Closure | undefined = closure;
    try {
      const body = {
        title: v.title,
        date_from: v.from,
        date_to: v.to,
        days: v.days,
        hour_from: v.hourFrom,
        hour_to: v.hourTo,
        edges,
      };
      const unchanged =
        closure &&
        v.title.trim() === closure.title.trim() &&
        sameEdges(closure.edges, edges) &&
        sameTerm(v, {
          title: closure.title,
          from: closure.date_from,
          to: closure.date_to,
          days: closure.days,
          hourFrom: closure.hour_from,
          hourTo: closure.hour_to,
        });
      if (!unchanged) {
        try {
          saved = closure
            ? await unwrap<Closure>(
                updateClosure(closure.id, { ...body, revision: closure.revision }),
              )
            : await unwrap<Closure>(createClosure(body));
        } catch (e) {
          setError({ kind: "save", detail: e instanceof ApiError ? e.message : null });
          return;
        }
        qc.setQueryData(["/api/closures", saved.id], saved);
        setTermDraft(String(saved.id), null);
        setTermDraft("new", null);
        // Commit the id at once, so a retry of the computation targets this draft.
        set({ closure: String(saved.id) }, { replace: true });
      }
      if (!saved) return;
      const focus = date >= v.from && date <= v.to ? date : v.from;
      const job = await unwrap<ImpactJob>(startImpactJob(saved.id, { focus_date: focus }));
      rememberJob(saved.id, job.id);
      qc.setQueryData(["/api/impact-jobs", job.id], job);
      set({ closure: String(saved.id), step: 3, date: focus, view: "zmena" });
    } catch (e) {
      setError({ kind: "start", detail: e instanceof ApiError ? e.message : null });
    } finally {
      setBusy(false);
    }
  });

  return (
    <form onSubmit={submit} noValidate data-testid="closure-form" className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between pl-7">
        <p className="text-sm">
          {streets} ·{" "}
          {sections.some((s) => s.direction === "oba směry") ? "oba směry" : "jeden směr"} ·{" "}
          {formatLength(totalM)}
        </p>
        <Button type="button" variant="tertiary" onClick={() => set({ step: 1 })}>
          Upravit
        </Button>
      </div>

      <ConflictBanner
        edges={edges}
        excludeId={closure?.id}
        term={{
          from: values.from,
          to: values.to,
          days: values.days ?? [],
          hourFrom: values.hourFrom,
          hourTo: values.hourTo,
        }}
      />

      <Field data-invalid={!!form.formState.errors.title}>
        <FieldLabel htmlFor="title">Název práce</FieldLabel>
        <Input
          id="title"
          aria-invalid={!!form.formState.errors.title}
          {...form.register("title")}
        />
        <FieldError errors={[form.formState.errors.title]} />
      </Field>

      <Field data-invalid={!!form.formState.errors.to}>
        <FieldLabel htmlFor="term">Termín od–do</FieldLabel>
        <Popover>
          <PopoverTrigger
            render={
              <Button
                id="term"
                type="button"
                variant="secondary"
                className="w-full justify-start gap-2 px-3 font-normal"
              />
            }
          >
            <CalendarIcon aria-hidden />
            {formatDateRange(from, to)}
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto p-2">
            <Calendar
              mode="range"
              locale={cs}
              weekStartsOn={1}
              numberOfMonths={1}
              defaultMonth={isoToDate(from)}
              selected={{ from: isoToDate(from), to: isoToDate(to) }}
              onSelect={(r) => {
                if (r?.from) form.setValue("from", dateToIso(r.from), { shouldValidate: true });
                form.setValue("to", dateToIso(r?.to ?? r?.from ?? isoToDate(from)), {
                  shouldValidate: true,
                });
              }}
              labels={{ labelPrevious: () => "Předchozí měsíc", labelNext: () => "Další měsíc" }}
            />
          </PopoverContent>
        </Popover>
        <FieldError errors={[form.formState.errors.to]} />
      </Field>

      <FieldSet data-invalid={!!form.formState.errors.days}>
        <FieldLegend variant="label">Dny</FieldLegend>
        <Controller
          control={form.control}
          name="days"
          render={({ field }) => (
            <ToggleGroup
              multiple
              aria-label="Dny v týdnu"
              value={field.value.map(String)}
              onValueChange={(v) => field.onChange(v.map(Number).sort((a, b) => a - b))}
              spacing={0}
              className="w-full justify-between"
            >
              {DAYS.map((d, i) => (
                <ToggleGroupItem
                  key={d}
                  value={String(i + 1)}
                  className="size-11 rounded-lg! border border-border-strong font-bold data-[pressed]:border-black data-[pressed]:bg-black data-[pressed]:text-white"
                >
                  {d}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )}
        />
        <FieldError errors={[form.formState.errors.days]} />
      </FieldSet>

      <FieldSet data-invalid={!!form.formState.errors.hourTo}>
        <FieldLegend variant="label" className="flex items-center gap-2">
          <TimerIcon aria-hidden className="size-4" />
          Denní okno
        </FieldLegend>
        <div className="flex items-center gap-2">
          <NativeSelect aria-label="Od" {...form.register("hourFrom", { valueAsNumber: true })}>
            {Array.from({ length: 24 }, (_, h) => (
              <NativeSelectOption key={h} value={h}>
                {formatHour(h)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <span aria-hidden>–</span>
          <NativeSelect aria-label="Do" {...form.register("hourTo", { valueAsNumber: true })}>
            {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
              <NativeSelectOption key={h} value={h}>
                {formatHour(h)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <FieldError errors={[form.formState.errors.hourTo]} />
      </FieldSet>

      {reviewer && <p className="text-sm">Posuzovatel: {reviewer.name}</p>}

      {error && (
        <Alert
          className="border-red-700 bg-status-rejected-bg"
          data-testid="error-state"
          data-kind="compute"
        >
          <AlertTitle className="text-status-rejected">
            {error.kind === "save" ? "Návrh se nepodařilo uložit" : "Výpočetní služba nedostupná"}
          </AlertTitle>
          <AlertDescription className="text-foreground">
            {error.kind === "save"
              ? "Údaje zůstaly ve formuláři. Zkuste to znovu, nic nemusíte zadávat."
              : "Dopad teď nelze spočítat. Návrh zůstal uložen i s vybranými úseky a termínem – nic nemusíte zadávat znovu."}
            {error.detail && <span className="block text-xs text-text-2">{error.detail}</span>}
          </AlertDescription>
        </Alert>
      )}
      {!signedIn && (
        <p className="text-sm text-text-2" id="signin-needed">
          Pro uložení návrhu a výpočet dopadu se{" "}
          <Button
            type="button"
            variant="link"
            className="h-auto min-h-0 p-0 align-baseline text-sm text-link underline"
            // Opens the profile menu (desktop panel header / phone top bar).
            onClick={() =>
              document.querySelector<HTMLElement>("[data-testid=login-button]")?.click()
            }
          >
            přihlaste
          </Button>
          .
        </p>
      )}
      <Button
        type="submit"
        className="mt-2 w-full"
        disabled={busy || !signedIn}
        aria-describedby={signedIn ? undefined : "signin-needed"}
      >
        <CalculatorIcon aria-hidden />
        {busy ? "Ukládá se a počítá…" : error ? "Zkusit znovu" : "Spočítat dopad"}
      </Button>
    </form>
  );
}
