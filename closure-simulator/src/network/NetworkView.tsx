import { type ReactNode, useState } from 'react';
import type { AuditCheck, EventRole, Events, NetworkAudit, Sensors } from '../types';
import { useJson } from '../useJson';
import { fmtInt, shortDate } from '../format';
import { type LayerId, NetworkMap, ROLE_COLOR, SOURCE_COLOR, type Selection, isHeldOut } from './NetworkMap';

const ROLE_LABEL: Record<EventRole, string> = {
  development: 'ladění',
  heldout: 'test',
  sealed: 'zapečetěno',
  prospective: 'budoucí',
  confounder: 'souběh',
  'null-check': 'kontrola nuly',
  excluded: 'vyřazeno',
};
const SOURCE_LABEL = { enclod: 'EnCLOD', invipo: 'Invipo', telraam: 'Telraam', rsd: 'ŘSD sčítání' } as const;

const fmtValue = (v: number | string) => (typeof v === 'number' ? (Number.isInteger(v) ? fmtInt(v) : v.toLocaleString('cs-CZ', { maximumFractionDigits: 4 })) : v.length > 16 ? `${v.slice(0, 12)}…` : v);

export function NetworkView({ header }: { header: ReactNode }) {
  const [audit, auditError] = useJson<NetworkAudit>('network-audit.json');
  const [attempt, setAttempt] = useState(0);
  const [sensors, sensorsError] = useJson<Sensors>(attempt ? `sensors.json?retry=${attempt}` : 'sensors.json');
  const [events] = useJson<Events>('events.json');
  const [selected, setSelected] = useState<Selection>(null);
  const [focus, setFocus] = useState<[number, number] | null>(null);
  const [visible, setVisible] = useState<Record<LayerId, boolean>>({
    roads: true, problems: true, enclod: true, invipo: true, telraam: true, rsd: true, controllers: true, events: true,
  });


  if (auditError) return <p className="boot error">Síť není sestavená ({auditError}). Spusťte „python -m network“.</p>;
  if (!audit) return <p className="boot">Načítám…</p>;

  const count = (source: keyof typeof SOURCE_LABEL) => sensors?.sensors.filter((s) => s.source === source).length ?? 0;
  const matched = (source: keyof typeof SOURCE_LABEL) => sensors?.sensors.filter((s) => s.source === source && s.status === 'matched').length ?? 0;
  const layerRows: { id: LayerId; label: string; n: string; color?: string }[] = [
    { id: 'roads', label: 'Silnice', n: fmtInt(audit.counts.passengerEdges) },
    { id: 'problems', label: 'Problémy sítě', n: fmtInt(audit.problems.length), color: '#e8590c' },
    ...(Object.keys(SOURCE_LABEL) as (keyof typeof SOURCE_LABEL)[]).map((k) => ({
      id: k as LayerId,
      label: SOURCE_LABEL[k],
      n: sensors ? `${matched(k)} / ${count(k)}` : '–',
      color: SOURCE_COLOR[k],
    })),
    { id: 'controllers', label: 'Řadiče SSZ', n: sensors ? `${sensors.controllers.filter((c) => c.status === 'matched').length} / ${sensors.controllers.length}` : '–', color: SOURCE_COLOR.invipo },
    { id: 'events', label: 'Uzavírky v registru', n: events ? String(events.events.length) : '–', color: ROLE_COLOR.confounder },
  ];

  const choose = (s: Selection, at?: [number, number]) => {
    setSelected(s);
    if (at) setFocus([...at]);
  };

  return (
    <>
      <main id="stage">
        <NetworkMap audit={audit} sensors={sensors} events={events} visible={visible} selected={selected} onSelect={setSelected} focus={focus} />
      </main>
      <aside id="panel" aria-label="Ovládání">
        {header}

        <section className="block" aria-labelledby="h-checks">
          <h2 id="h-checks">Kontroly sestavení sítě</h2>
          <p className="note">Kontrolují vstupy a postup sestavení, nejde o přesnost modelu.</p>
          <CheckGroup title="Síť" testId="net-checks-status" checks={audit.checks} />
          {sensors ? (
            <CheckGroup title="Senzory" testId="sensor-checks-status" checks={sensors.checks} />
          ) : (
            <>
              <div className="block-head">
                <h3>Senzory</h3>
                <span className="status" data-state={sensorsError ? 'error' : 'busy'} data-testid="sensor-checks-status">
                  {sensorsError ? 'nelze načíst' : 'načítám'}
                </span>
              </div>
              {sensorsError && (
                <p className="note warn" role="alert">
                  Kontroly senzorů nelze načíst ({sensorsError}).{' '}
                  <button type="button" className="btn btn-quiet" onClick={() => setAttempt((n) => n + 1)}>Zkusit znovu</button>
                </p>
              )}
            </>
          )}
          <p className="note">
            {fmtInt(audit.counts.inCityPassengerEdges)} úseků ve městě · {audit.counts.signalisedJunctions} křižovatek se SSZ · {audit.sumo}
          </p>
        </section>

        <section className="block" aria-labelledby="h-layers">
          <h2 id="h-layers" className="visually-hidden">Vrstvy</h2>
          <ul className="layer-list">
            {layerRows.map((l) => (
              <li key={l.id}>
                <label>
                  <input type="checkbox" checked={visible[l.id]} onChange={(e) => setVisible((v) => ({ ...v, [l.id]: e.target.checked }))} />
                  <span className="swatch-dot" style={{ background: l.color ?? '#44515d' }} aria-hidden="true" />
                  <span className="label">{l.label}</span>
                  <span className="n" data-testid={`layer-${l.id}`}>{l.n}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        {selected && (
          <section className="block" aria-labelledby="h-detail" data-testid="detail">
            <div className="block-head">
              <h2 id="h-detail">Detail</h2>
              <button type="button" className="btn btn-quiet" onClick={() => setSelected(null)}>Zavřít</button>
            </div>
            <Detail selected={selected} audit={audit} sensors={sensors} events={events} />
          </section>
        )}

        <section className="block" aria-labelledby="h-events">
          <div className="block-head">
            <h2 id="h-events">Uzavírky</h2>
            {events && <span className="meta" title={events.lock.sha256}>zámek {events.lock.sha256.slice(0, 8)}</span>}
          </div>
          {events ? (
            <ul className="event-list">
              {events.events.map((ev) => (
                <li key={ev.id}>
                  <button type="button" className="row-btn" onClick={() => choose({ kind: 'event', id: ev.id }, [ev.lon, ev.lat])}>
                    <span className="chip-role" style={{ background: ROLE_COLOR[ev.role] }}>{ev.id}</span>
                    <span className="title">{ev.title}</span>
                    <span className="when">{shortDate(ev.from)}–{shortDate(ev.to, true)} · {ROLE_LABEL[ev.role]}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="note">Registr zatím nevygenerován.</p>
          )}
        </section>

        <details className="block disclosure">
          <summary>Archiv dat</summary>
          {sensors ? (
            <table className="archive">
              <tbody>
                {sensors.archive.map((a) => (
                  <tr key={a.feed}>
                    <th scope="row">{a.feed}</th>
                    <td>{fmtInt(a.rows)}</td>
                    <td>{a.from ? `${shortDate(a.from.slice(0, 10))}–${shortDate((a.to ?? '').slice(0, 10), true)}` : '–'}</td>
                    <td>{a.sha256 ? <code title={a.sha256}>{a.sha256.slice(0, 8)}</code> : 'stahuje se'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="note">Archiv se ještě zpracovává.</p>
          )}
        </details>
      </aside>
    </>
  );
}

function CheckGroup({ title, testId, checks }: { title: string; testId: string; checks: AuditCheck[] }) {
  const passed = checks.filter((c) => c.pass).length;
  return (
    <>
      <div className="block-head">
        <h3>{title}</h3>
        <span className="status" data-state={passed === checks.length ? 'done' : 'error'} data-testid={testId}>
          {passed} / {checks.length}
        </span>
      </div>
      <ul className="check-list">
        {checks.map((c) => (
          <li key={c.id} data-testid={`check-${c.id}`}>
            <span className={c.pass ? 'mark ok' : 'mark fail'}>{c.pass ? '✓' : '✗'}</span>
            <span className="label">{c.label}</span>
            <span className="value" title={String(c.value)}>{fmtValue(c.value)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Detail({ selected, audit, sensors, events }: { selected: NonNullable<Selection>; audit: NetworkAudit; sensors: Sensors | null; events: Events | null }) {
  if (selected.kind === 'sensor') {
    const s = sensors?.sensors.find((x) => x.id === selected.id);
    if (!s) return null;
    const held = events && isHeldOut(s, new Set(events.heldOutSensors));
    return (
      <dl className="about">
        <dt>Senzor</dt>
        <dd>{s.name} · {SOURCE_LABEL[s.source]}</dd>
        <dt>Stav</dt>
        <dd>{s.status === 'matched' ? 'spárován' : `vyřazen: ${s.reason}`}{held ? ' · odložen pro test' : ''}</dd>
        {s.snap && (
          <>
            <dt>Úsek</dt>
            <dd>{s.edges.join(', ')} · {s.snap.distanceM.toFixed(0)} m, odchylka směru {s.snap.headingErrorDeg.toFixed(0)}°</dd>
          </>
        )}
        <dt>Data</dt>
        <dd>{s.coverage ? `${shortDate(s.coverage.from.slice(0, 10), true)} – ${shortDate(s.coverage.to.slice(0, 10), true)}` : 'bez dat v archivu'}</dd>
      </dl>
    );
  }
  if (selected.kind === 'controller') {
    const c = sensors?.controllers.find((x) => x.id === selected.id);
    if (!c) return null;
    return (
      <dl className="about">
        <dt>Řadič</dt>
        <dd>{c.name}</dd>
        <dt>Stav</dt>
        <dd>{c.status === 'matched' ? `SSZ ${c.tls}, ${c.distanceM?.toFixed(0)} m` : `vyřazen: ${c.reason}`}</dd>
      </dl>
    );
  }
  if (selected.kind === 'problem') {
    const p = audit.problems.find((x) => x.id === selected.id);
    if (!p) return null;
    return (
      <dl className="about">
        <dt>Problém</dt>
        <dd>{audit.problemTypes.find((t) => t.type === p.type)?.label ?? p.type}</dd>
        <dt>Hlášení</dt>
        <dd><code>{p.message}</code></dd>
      </dl>
    );
  }
  if (selected.kind === 'event') {
    const ev = events?.events.find((x) => x.id === selected.id);
    if (!ev) return null;
    return (
      <dl className="about">
        <dt>Uzavírka</dt>
        <dd>{ev.id} · {ev.title}</dd>
        <dt>Období</dt>
        <dd>{shortDate(ev.from, true)} – {shortDate(ev.to, true)} · {ROLE_LABEL[ev.role]}</dd>
        {ev.streets.length > 0 && (<><dt>Ulice</dt><dd>{ev.streets.join(', ')}</dd></>)}
        <dt>Senzory</dt>
        <dd>{ev.sensors.length}</dd>
        {ev.note && (<><dt>Pozn.</dt><dd>{ev.note}</dd></>)}
        <dt>Zdroje</dt>
        <dd>{ev.sources.map((u, i) => <a key={u} href={u}>{i ? ', ' : ''}[{i + 1}]</a>)}{ev.ndic.length ? ` · NDIC ${ev.ndic.length}×` : ''}</dd>
      </dl>
    );
  }
  return (
    <dl className="about">
      <dt>Úsek</dt>
      <dd><code>{selected.id}</code></dd>
    </dl>
  );
}
