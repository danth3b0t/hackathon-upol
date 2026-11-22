import { type ImpactJob, startImpactJob } from "@uzavirky/api-client";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  CalculatorIcon,
  MapIcon,
  MailIcon,
  PencilIcon,
  PhoneIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DayStrip } from "#components/day-strip";
import { StatusBadge, TimeBadge } from "#components/status-badge";
import { Button } from "#components/ui/button";
import { Skeleton } from "#components/ui/skeleton";
import { type Closure, unwrap, useClosure, useImpactDays, useSession } from "#lib/api";
import {
  formatDate,
  formatDateRange,
  formatDateWithWeekday,
  formatNumber,
  formatWindow,
  plural,
  withUnit,
} from "#lib/format";
import { useAppSearch, useSetSearch } from "#lib/search";
import { useMapData } from "../../map/map-data";
import { DetourList } from "../../plan/detour-list";
import { DayStatus, Kpi, pickDay } from "../../plan/step-impact";
import { useMyClosures } from "./closures-tab";
import { ApplicantDecision, DecisionRecord, ReviewerDecision } from "./decision";
import {
  dayOf,
  eventLabel,
  formatDays,
  matchesFilter,
  provenance,
  relativeTerm,
  type Role,
} from "./lifecycle";
import { useShowClosureOnMap } from "./map-focus";
import { MultiOwnerNote } from "./reviewer-note";
import { WithdrawAction } from "./withdraw";

/** Closure detail in the Uzavírky tab: reviewer D-10, applicant D-12 (and pending / rejected / withdrawn). */
export function ClosureDetail({ id, role }: { id: number; role: Role | null }) {
  const q = useClosure(id);
  const set = useSetSearch();
  const { q: list } = useMyClosures();
  const heading = useRef<HTMLHeadingElement>(null);
  const loaded = !!q.data;
  // The tab stays mounted when hidden; draw only while it is shown.
  const { tab } = useAppSearch();
  useShowClosureOnMap(tab === "uzavirky" ? q.data?.edges : undefined);
  useEffect(() => {
    if (loaded) heading.current?.focus();
  }, [loaded]);
  const queue = (list.data?.items ?? []).filter((c) => matchesFilter(c, "pending")).length;
  const back = (
    <Button
      variant="tertiary"
      className="self-start px-2"
      onClick={() => set({ detail: undefined })}
    >
      <ArrowLeftIcon aria-hidden />
      {role === "reviewer" ? `K posouzení (${queue})` : role ? "Moje uzavírky" : "Zpět"}
    </Button>
  );
  if (q.isLoading)
    return (
      <>
        {back}
        <div
          role="status"
          aria-label="Načítání uzavírky"
          data-testid="loading-state"
          className="flex flex-col gap-2"
        >
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-24 w-full" />
        </div>
      </>
    );
  if (!q.data)
    return (
      <>
        {back}
        <p role="alert" data-testid="error-state" data-kind="detail" className="text-sm">
          Uzavírku se nepodařilo načíst. Rozpracované návrhy vidí jen jejich žadatel.
        </p>
      </>
    );
  const c = q.data;
  const reviewerHere = role === "reviewer" && c.can.decide;
  return (
    <article
      data-testid="closure-detail"
      data-closure-id={c.id}
      data-status={c.status}
      aria-labelledby="closure-detail-title"
      className="flex flex-col gap-4"
    >
      {back}
      <header className="flex flex-col gap-2">
        <p className="text-xs text-text-2">
          {reviewerHere ? "Uzavírka k posouzení" : "Detail uzavírky"}
        </p>
        <h2
          id="closure-detail-title"
          ref={heading}
          tabIndex={-1}
          className="text-sm font-bold outline-none"
        >
          {c.title}
        </h2>
        <p className="flex flex-wrap gap-1">
          <StatusBadge status={c.status} />
          {c.time_label && <TimeBadge label={c.time_label} />}
        </p>
      </header>
      <Facts closure={c} />
      <Impact closure={c} />
      {c.decision && (
        <section aria-labelledby="decision-h" className="flex flex-col gap-2">
          <h3 id="decision-h" className="text-sm font-bold">
            Rozhodnutí
          </h3>
          <DecisionRecord decision={c.decision} />
        </section>
      )}
      {reviewerHere && <ReviewerDecision closure={c} />}
      {role === "applicant" && (c.can.decide || c.decision) && (
        <div className="flex flex-col gap-1">
          <ApplicantDecision closure={c} />
          {c.can.decide && (
            <p className="text-xs text-text-2">
              Rozhodnutí zaznamenejte, až obdržíte oficiální odpověď posuzovatele. Podklady
              posuzovateli zasíláte datovou schránkou nebo e-mailem, mimo aplikaci.
            </p>
          )}
        </div>
      )}
      <Detours closure={c} />
      <Timeline closure={c} />
      {c.status === "draft" && c.can.edit && (
        <Button
          variant="secondary"
          onClick={() =>
            set({
              tab: "plan",
              mode: "doprava",
              closure: String(c.id),
              seg: c.edges,
              step: 2,
              detail: undefined,
            })
          }
        >
          <PencilIcon aria-hidden />
          Pokračovat v návrhu
        </Button>
      )}
      <WithdrawAction closure={c} />
    </article>
  );
}

function Facts({ closure: c }: { closure: Closure }) {
  const contact = c.applicant.contact;
  const today = useSession().data?.today;
  const { index } = useMapData();
  // A section = both directions of a street segment; without the network yet, count edges.
  const sections = index ? new Set(c.edges.map((e) => index.sectionId(e))).size : c.edges.length;
  const rows: [string, React.ReactNode][] = [
    [
      "Termín",
      `${formatDateRange(c.date_from, c.date_to)} · ${formatDays(c.days)}` +
        (today && c.status !== "withdrawn" && c.status !== "rejected"
          ? ` · ${relativeTerm(c.date_from, c.date_to, today)}`
          : ""),
    ],
    ["Denní okno", formatWindow(c.hour_from, c.hour_to)],
    [
      "Úseky",
      `${plural(sections, ["úsek", "úseky", "úseků"])} · ${withUnit(formatNumber(Math.round(c.length_m)), "m")}`,
    ],
    ["Žadatel", c.applicant.org.name],
  ];
  if (c.ref_no) rows.push(["Číslo žádosti", c.ref_no]);
  if (c.reviewer)
    rows.push([
      "Posuzovatel",
      <>
        {c.reviewer.name}
        <MultiOwnerNote closure={c} />
      </>,
    ]);
  if (c.decision?.reference) rows.push(["Č. j. rozhodnutí", c.decision.reference]);
  return (
    <div className="flex flex-col gap-2">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-text-2">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {/* The API sends contacts only to signed-in users; anonymous viewers never get them. */}
      {contact && (
        <div className="flex flex-col rounded-lg bg-surface-subtle p-3 text-sm">
          <span className="text-text-2">Kontaktní osoba</span>
          <span className="font-bold">{contact.name}</span>
          <a
            href={`mailto:${contact.email}`}
            className="flex min-h-11 items-center gap-2 text-link underline"
          >
            <MailIcon aria-hidden className="size-4" />
            {contact.email}
          </a>
          <a
            href={`tel:${contact.phone.replace(/\s/g, "")}`}
            className="flex min-h-11 items-center gap-2 text-link underline"
          >
            <PhoneIcon aria-hidden className="size-4" />
            {contact.phone}
          </a>
        </div>
      )}
    </div>
  );
}

/** KPI of the chosen day (read-only reuse of the result step). */
function Impact({ closure: c }: { closure: Closure }) {
  const { date } = useAppSearch();
  const [started, setStarted] = useState(false);
  const days = useImpactDays(c.id);
  const day = pickDay(days.data ?? [], date);
  const busy = days.data?.some((d) => d.status === "queued" || d.status === "running") ?? false;
  // After "Spočítat dopad", a second observer polls the same query until no day is computing.
  useImpactDays(started && (busy || day?.status === "missing") ? c.id : undefined, true);
  // Owner or assigned reviewer may run the model (the API checks it too).
  const mayCompute = c.can.decide || c.can.withdraw || c.can.edit;
  const compute = useMutation({
    mutationFn: () => unwrap<ImpactJob>(startImpactJob(c.id, { focus_date: day?.date ?? null })),
    onSuccess: () => setStarted(true),
  });
  const missing = !!day && ["missing", "error", "cancelled"].includes(day.status);
  return (
    <section aria-labelledby="impact-h" className="flex flex-col gap-2" data-testid="detail-impact">
      <h3 id="impact-h" className="text-sm font-bold">
        Dopad uzavírky · modelový odhad
      </h3>
      {day && (
        <p className="text-xs text-text-2">
          {formatDateWithWeekday(day.date)} · {formatWindow(c.hour_from, c.hour_to)}
        </p>
      )}
      {days.data && days.data.length > 0 && <DayStrip days={days.data} closureId={c.id} />}
      {days.isError ? (
        <p className="text-sm text-text-2">Dopad se nepodařilo načíst.</p>
      ) : (
        <DayStatus day={day} loading={days.isLoading} />
      )}
      {day?.summary && <Kpi summary={day.summary} />}
      {mayCompute && missing && !busy && (
        <Button
          variant="secondary"
          data-testid="detail-compute"
          disabled={compute.isPending}
          onClick={() => compute.mutate()}
        >
          <CalculatorIcon aria-hidden />
          {compute.isPending ? "Spouští se…" : "Spočítat dopad"}
        </Button>
      )}
      {compute.isError && (
        <p role="alert" className="text-sm text-status-rejected">
          Výpočet se nepodařilo spustit:{" "}
          {compute.error instanceof Error ? compute.error.message : "zkuste to znovu"}.
        </p>
      )}
    </section>
  );
}

/** Detours of the closure for the chosen day and a way to the full result on the map. */
function Detours({ closure: c }: { closure: Closure }) {
  const { date } = useAppSearch();
  const set = useSetSearch();
  const days = useImpactDays(c.id);
  const day = pickDay(days.data ?? [], date);
  return (
    <div className="flex flex-col gap-2">
      <DetourList edges={c.edges} runKey={day?.status === "done" ? day.key : null} />
      <Button
        variant="secondary"
        onClick={() =>
          set({
            tab: "plan",
            mode: "doprava",
            closure: String(c.id),
            seg: c.edges,
            step: 3,
            date: day?.date ?? c.date_from,
            view: "zmena",
          })
        }
      >
        <MapIcon aria-hidden />
        Zobrazit dopad a objížďky na mapě
      </Button>
    </div>
  );
}

/** "Průběh stavu": provenance and the quoted comment only on the decision step (frame 99). */
function Timeline({ closure: c }: { closure: Closure }) {
  if (c.history.length === 0) return null;
  return (
    <section aria-labelledby="timeline-h" className="flex flex-col gap-2">
      <h3 id="timeline-h" className="text-sm font-bold">
        Průběh stavu
      </h3>
      <ol
        data-testid="status-timeline"
        className="flex flex-col gap-3 border-l-2 border-divider pl-4"
      >
        {c.history.map((e, i) => (
          <li key={i} className="flex flex-col gap-0.5 text-sm" data-kind={e.kind}>
            <span className="font-bold">{eventLabel(e.kind, c.decision)}</span>
            <span className="text-xs text-text-2">{formatDate(dayOf(e.at))}</span>
            {e.kind === "decided" && c.decision && (
              <>
                <span className="text-xs">{provenance(c.decision)}</span>
                {c.decision.comment && <q className="text-xs italic">{c.decision.comment}</q>}
              </>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
