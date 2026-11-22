import {
  cancelImpactJob,
  type ImpactDay,
  type ImpactJob,
  startImpactJob,
} from "@uzavirky/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { submitClosure } from "@uzavirky/api-client";
import { type Status, StatusBadge } from "#components/status-badge";
import {
  ChevronDownIcon,
  PencilIcon,
  RotateCwIcon,
  SendIcon,
  TriangleAlertIcon,
  InfoIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "#components/ui/alert";
import { Button } from "#components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "#components/ui/collapsible";
import { Progress } from "#components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "#components/ui/tabs";
import { unwrap, useClosure, useImpactDays, useImpactJob } from "#lib/api";
import {
  formatDateRange,
  formatDateWithWeekday,
  formatElapsed,
  formatSigned,
  formatWindow,
  withUnit,
} from "#lib/format";
import { useReducedMotion } from "#lib/media";
import { useAppSearch, useSetSearch } from "#lib/search";
import { DetourList } from "./detour-list";
import { forgetJob, recallJob, rememberJob } from "./jobs";

/** Step 3 "Dopad": progress of the running job (D-06), else the result for the chosen day (D-07). */
export function StepImpact() {
  const { closure } = useAppSearch();
  const closureId = Number(closure);
  const [jobId, setJobId] = useState(() => recallJob(closureId));
  const job = useImpactJob(jobId);
  const running = job.data && (job.data.status === "queued" || job.data.status === "running");
  if (running)
    return (
      <Computing
        job={job.data!}
        onCancelled={() => {
          forgetJob(closureId);
          setJobId(null);
        }}
      />
    );
  if (job.data?.status === "error") {
    return (
      <ComputeError
        onRetry={async () => {
          const j = await unwrap<ImpactJob>(startImpactJob(closureId, {}));
          rememberJob(closureId, j.id);
          setJobId(j.id);
        }}
      />
    );
  }
  return <Result closureId={closureId} justFinished={job.data?.status === "done"} />;
}

function Computing({ job, onCancelled }: { job: ImpactJob; onCancelled: () => void }) {
  const set = useSetSearch();
  const reduce = useReducedMotion();
  const [now, setNow] = useState(() => Date.now());
  const started = useRef(Date.now() - job.elapsed_s * 1000);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const elapsed = Math.max(job.elapsed_s, (now - started.current) / 1000);
  const pct = Math.round(job.progress * 100);
  return (
    <section
      role="status"
      aria-live="polite"
      data-testid="compute-progress"
      data-status="running"
      className="flex flex-col gap-3 rounded-lg border border-divider bg-white p-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold">Počítá se dopad…</h2>
        <span
          className="text-sm"
          data-testid="compute-elapsed"
          aria-label={`Uplynulý čas ${formatElapsed(elapsed)}`}
        >
          {formatElapsed(elapsed)}
        </span>
      </div>
      {/* Reduced motion: stepwise value only (no indeterminate animation). */}
      <Progress
        value={reduce ? Math.floor(pct / 10) * 10 : pct}
        aria-label="Průběh výpočtu"
        className="h-1"
      />
      {job.groups_total > 1 && (
        <p className="text-xs text-text-2">
          Hotovo {job.groups_done} z {job.groups_total} typů dní
        </p>
      )}
      <p className="text-xs text-text-2">Mapa zůstává čitelná, úpravy jsou uzamčeny.</p>
      {reduce && (
        <p className="text-xs text-text-2">
          Animace jsou vypnuté podle nastavení systému. Průběh se mění po krocích bez pohyblivého
          pruhu.
        </p>
      )}
      <div>
        <Button
          variant="secondary"
          onClick={async () => {
            await cancelImpactJob(job.id).catch(() => {});
            onCancelled();
            set({ step: 2 });
          }}
        >
          Zrušit
        </Button>
      </div>
    </section>
  );
}

function ComputeError({ onRetry }: { onRetry: () => void }) {
  const set = useSetSearch();
  return (
    <Alert
      className="border-red-700 bg-status-rejected-bg"
      data-testid="error-state"
      data-kind="compute"
    >
      <AlertTitle className="text-status-rejected">Výpočetní služba nedostupná</AlertTitle>
      <AlertDescription className="flex flex-col gap-2 text-foreground">
        Dopad teď nelze spočítat. Návrh zůstal uložen i s vybranými úseky a termínem – nic nemusíte
        zadávat znovu.
        <span className="flex gap-2">
          <Button onClick={onRetry} autoFocus>
            <RotateCwIcon aria-hidden />
            Zkusit znovu
          </Button>
          <Button variant="secondary" onClick={() => set({ step: 2 })}>
            Pokračovat později
          </Button>
        </span>
      </AlertDescription>
    </Alert>
  );
}

/** Day of the strip whose result is shown: the URL date if it is a closure day, else the first one. */
export function pickDay(days: ImpactDay[], date: string): ImpactDay | undefined {
  return days.find((d) => d.date === date) ?? days[0];
}

function Result({ closureId, justFinished }: { closureId: number; justFinished: boolean }) {
  const { date, view } = useAppSearch();
  const set = useSetSearch();
  const qc = useQueryClient();
  const closure = useClosure(closureId);
  const days = useImpactDays(closureId);
  const heading = useRef<HTMLHeadingElement>(null);
  const day = pickDay(days.data ?? [], date);
  const s = day?.summary;
  useEffect(() => {
    if (!justFinished) return;
    void qc.invalidateQueries({ queryKey: ["/api/closures", closureId, "impact/days"] });
    // Move focus to the result only if it was on the (now gone) run/cancel controls.
    if (document.activeElement === document.body) heading.current?.focus();
  }, [justFinished, closureId, qc]);
  const c = closure.data;
  const submit = useMutation({
    mutationFn: () => unwrap(submitClosure(closureId, {})),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/closures"] }),
  });
  return (
    <section
      data-testid="impact-result"
      data-closure-id={closureId}
      data-run-key={day?.key}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-0.5">
        <h2 ref={heading} tabIndex={-1} className="text-sm font-bold outline-none">
          Dopad uzavírky · modelový odhad
        </h2>
        {day && c && (
          <p className="text-xs text-text-2">
            {formatDateWithWeekday(day.date)} · {formatWindow(c.hour_from, c.hour_to)}
          </p>
        )}
      </div>
      <p role="status" className="sr-only">
        {s?.veh_hours_delta != null && !s.lost_trips && !s.no_exposure
          ? `Výpočet dokončen. Zdržení navíc ${formatSigned(s.veh_hours_delta)} voz·h.`
          : day?.status === "done"
            ? "Výpočet dokončen."
            : ""}
      </p>
      <Tabs value={view} onValueChange={(v) => set({ view: v as typeof view })}>
        <TabsList className="h-11 w-full rounded-lg bg-surface-tint p-1">
          {[
            ["celkovy", "Celkový provoz"],
            ["zmena", "Změna"],
            ["objizdky", "Objížďky"],
          ].map(([v, l]) => (
            <TabsTrigger
              key={v}
              value={v}
              className="h-9 font-normal text-foreground data-active:bg-foreground! data-active:font-bold data-active:text-white!"
            >
              {l}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {days.isError ? (
        <p className="text-sm text-text-2">
          Návrh se nepodařilo načíst. Rozpracované návrhy vidí jen přihlášený žadatel.
        </p>
      ) : (
        <DayStatus day={day} loading={days.isLoading} />
      )}
      {s && <Kpi summary={s} />}
      <DetourList runKey={day?.status === "done" ? day.key : null} />
      {view !== "objizdky" && s && s.streets.length > 0 && (
        <Collapsible data-testid="top-changes" className="border-b border-divider">
          <CollapsibleTrigger className="flex h-11 w-full items-center justify-between text-sm font-bold">
            Největší změny ({s.streets.length})
            <ChevronDownIcon aria-hidden className="size-4" />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="flex flex-col gap-1 pb-3 text-sm">
              {s.streets.map((st) => (
                <li key={st.name} data-testid="top-change" className="flex justify-between">
                  <span>
                    {st.d_flow >= 0 ? "▲" : "▼"} {st.name}
                  </span>
                  <span className="font-bold">
                    {withUnit(formatSigned(Math.round(st.d_flow)), "voz/h")}
                  </span>
                </li>
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      )}
      <div className="flex flex-col gap-2 pt-2">
        {c?.status === "draft" || !c ? (
          <Button
            data-testid="submit-closure"
            disabled={!c?.can.submit || submit.isPending}
            onClick={() => submit.mutate()}
          >
            <SendIcon aria-hidden />
            {submit.isPending ? "Odesílá se…" : "Uložit a sdílet s posuzovatelem"}
          </Button>
        ) : (
          <p role="status" data-testid="submitted" className="flex items-center gap-2 text-sm">
            <StatusBadge status={c.status as Status} />
            {c.status === "pending" && `Odesláno posuzovateli ${c.reviewer?.name ?? ""}`.trim()}
          </p>
        )}
        {submit.isError && (
          <p role="alert" className="text-sm text-status-rejected">
            Odeslání se nepodařilo:{" "}
            {submit.error instanceof Error ? submit.error.message : "zkuste to znovu"}.
          </p>
        )}
        {c?.can.edit && (
          <Button variant="tertiary" onClick={() => set({ step: 2 })}>
            <PencilIcon aria-hidden />
            Upravit návrh
          </Button>
        )}
        {c && (
          <p className="text-xs text-text-2">
            {c.title} · {formatDateRange(c.date_from, c.date_to)} ·{" "}
            {formatWindow(c.hour_from, c.hour_to)}
            {c.status === "draft" && " · návrh uložen"}
          </p>
        )}
      </div>
    </section>
  );
}

function DayStatus({ day, loading }: { day: ImpactDay | undefined; loading: boolean }) {
  if (loading) return <p className="text-sm text-text-2">Načítáme výsledek…</p>;
  if (!day) return <p className="text-sm text-text-2">V termínu není žádný den uzavírky.</p>;
  if (day.status === "done") return null;
  if (day.status === "unavailable")
    return (
      <Alert className="bg-surface-subtle">
        <InfoIcon aria-hidden />
        <AlertDescription>
          {day.error ?? "Pro tento den zatím model nemá podklady."}
        </AlertDescription>
      </Alert>
    );
  if (day.status === "running" || day.status === "queued")
    return <p className="text-sm text-text-2">Výsledek pro tento den se počítá…</p>;
  if (day.status === "error")
    return <p className="text-sm text-status-rejected">Výpočet pro tento den selhal.</p>;
  return (
    <p className="text-sm text-text-2">
      Pro tento den zatím výsledek není. Spočítejte dopad znovu.
    </p>
  );
}

function Kpi({ summary: s }: { summary: NonNullable<ImpactDay["summary"]> }) {
  if (s.no_exposure)
    return (
      <div
        data-testid="impact-warning"
        data-kind="zero-exposure"
        className="flex gap-2 rounded-lg border border-divider bg-surface-subtle p-3 text-sm"
      >
        <InfoIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
        V tomto okně model neukazuje žádný provoz na uzavřených úsecích.
      </div>
    );
  if (s.lost_trips)
    return (
      <div
        data-testid="impact-warning"
        data-kind="lost-trips"
        className="flex gap-2 rounded-lg border border-status-pending bg-status-pending-bg p-3 text-sm font-bold text-status-pending"
      >
        <TriangleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
        {s.lost} cest nezačalo – součet času nelze vykládat jako úsporu
      </div>
    );
  if (s.veh_hours_delta == null) return null;
  return (
    <div className="flex items-center justify-between border-b border-divider py-1.5">
      <span className="text-sm">Zdržení navíc</span>
      <span data-testid="kpi-delay" className="flex items-baseline gap-1">
        <span className="text-2xl font-bold">{formatSigned(Math.round(s.veh_hours_delta))}</span>
        <span className="text-sm">voz·h</span>
      </span>
    </div>
  );
}
