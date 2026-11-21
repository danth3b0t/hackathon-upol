import { type ReactNode, useEffect, useMemo, useState } from 'react';
import type { Bottleneck, Check, ScenarioId, Trips } from '../types';
import { useJson } from '../useJson';
import { SimMap } from './SimMap';
import { decode, passed, queueTail, stepAt, vehiclesAt } from './playback';

const two = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 2 });
const three = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 3 });
const whole = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 });

const SCENARIOS: { id: ScenarioId; label: string }[] = [
  { id: 'bottleneck', label: 'Jedno zúžení' },
  { id: 'spill_finite', label: 'Vzdutí 196 m' },
  { id: 'spill_long', label: 'Vzdutí 3 km' },
];
const SPEEDS = [10, 30, 60];

const LABEL: Record<Check['id'], [string, string]> = {
  peak: ['Největší fronta', 'voz.'],
  clearMin: ['Vyprázdnění', 'min'],
  vehHours: ['Čekání celkem', 'voz·h'],
  storageMax: ['Vozidel v mezilehlém úseku', 'voz.'],
  fullMin: ['Úsek zaplněn', 'min'],
  bnRatePerMin: ['Průjezd zúžením 30–60 min', 'voz./min'],
  upstreamPeak: ['Fronta před zúžením', 'voz.'],
};

export const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function BottleneckView({ data, header }: { data: Bottleneck; header: ReactNode }) {
  const [id, setId] = useState<ScenarioId>('bottleneck');
  const scenario = data.scenarios[id];
  const [raw] = useJson<Trips>('bottleneck-trips.json');
  const trips = useMemo(() => (raw ? raw[id].map(decode) : null), [raw, id]);
  const offset = scenario.freeFlowS.bn; // queue clocks start when the first vehicle could pass the bottleneck
  const peakAt = (s: typeof scenario) => s.bottleneck.series.find(([, q]) => q === s.bottleneck.peak)![0] + s.freeFlowS.bn;
  const [t, setT] = useState(() => peakAt(scenario));
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(30);

  // each scenario opens paused at its largest queue
  const choose = (next: ScenarioId) => {
    setId(next);
    setPlaying(false);
    setT(peakAt(data.scenarios[next]));
  };

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const dt = ((now - last) / 1000) * speed;
      last = now;
      setT((x) => {
        const next = Math.min(scenario.endS, x + dt);
        if (next >= scenario.endS) setPlaying(false);
        return next;
      });
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, scenario.endS]);

  const bn = scenario.edges.find((e) => e.id === 'bn')!;
  const vehicles = trips ? vehiclesAt(trips, t) : [];
  const queue = stepAt(scenario.bottleneck.series, t - offset);
  const tail = queueTail(vehicles, bn.startM);
  const checks = scenario.checks;
  const ok = checks.filter((c) => c.ok).length;

  return (
    <>
      <main id="stage">
        <SimMap data={data} scenario={scenario} trips={trips} t={t} />
      </main>
      <aside id="panel" aria-label="Ovládání">
        {header}
        <section className="block">
          <div className="segmented" role="radiogroup" aria-label="Scénář">
            {SCENARIOS.map((s) => (
              <label key={s.id}>
                <input type="radio" name="scenario" checked={id === s.id} onChange={() => choose(s.id)} />
                <span>{s.label}</span>
              </label>
            ))}
          </div>
        </section>

        <section className="block" aria-labelledby="h-play">
          <div className="block-head">
            <h2 id="h-play">Přehrávání</h2>
            <output className="clock" data-testid="clock" aria-live="off">
              {clock(t)}
            </output>
          </div>
          <div className="player">
            <button type="button" className="btn btn-primary play" onClick={() => {
              if (t >= scenario.endS) setT(0);
              setPlaying((p) => !p);
            }} aria-label={playing ? 'Pozastavit' : 'Přehrát'} data-testid="play">
              {playing ? '❚❚' : '▶'}
            </button>
            <input type="range" min={0} max={scenario.endS} step={1} value={t} aria-label="Čas od začátku běhu"
              aria-valuetext={`${clock(t)} od začátku běhu`} data-testid="time"
              onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }} />
          </div>
          <div className="segmented speed" role="radiogroup" aria-label="Rychlost">
            {SPEEDS.map((s) => (
              <label key={s}>
                <input type="radio" name="speed" checked={speed === s} onChange={() => setSpeed(s)} />
                <span>×{s}</span>
              </label>
            ))}
          </div>
          <div className="kpis live">
            <div className="kpi">
              <div className="kpi-label">Fronta</div>
              <div className="kpi-value" data-testid="live-queue">{queue} <small>voz.</small></div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Kolona</div>
              <div className="kpi-value" data-testid="live-tail">{whole.format(tail)} <small>m</small></div>
            </div>
            {scenario.storage ? (
              <div className="kpi">
                <div className="kpi-label">Mezilehlý úsek</div>
                <div className="kpi-value" data-testid="live-storage">
                  {stepAt(scenario.storage.series, t - offset)} <small>/ {scenario.storage.capacity}</small>
                </div>
              </div>
            ) : (
              <div className="kpi">
                <div className="kpi-label">Projelo</div>
                <div className="kpi-value">{trips ? passed(trips, t, bn.startM + bn.lengthM) : '–'} <small>voz.</small></div>
              </div>
            )}
          </div>
        </section>

        <section className="block" aria-labelledby="h-checks">
          <div className="block-head">
            <h2 id="h-checks">Shoda s výpočtem fronty</h2>
            <span className="status" data-state={ok === checks.length ? 'done' : 'error'} data-testid="checks-status">
              {ok} / {checks.length} v toleranci
            </span>
          </div>
          <table className="checks">
            <tbody>
              {checks.map((c) => (
                <tr key={c.id} data-testid={`check-${c.id}`}>
                  <th scope="row">{LABEL[c.id][0]} <span className="unit">{LABEL[c.id][1]}</span></th>
                  <td>
                    <b>{three.format(c.engine)}</b>{' '}
                    <span className={c.ok ? 'mark ok' : 'mark fail'}>{c.ok ? '✓' : '✗'}</span>
                    <span className="ref">{c.relation === '<' ? `< ${two.format(c.reference)}` : `${two.format(c.reference)} ± ${two.format(c.tolerance)}`}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note">
            {data.setup.arrivalsPerMin} příjezdů/min po {data.setup.arrivalMin} min, zúžení {data.setup.servicePerMin}/min
            {scenario.storage ? `, výjezd ${data.setup.exitServicePerMin}/min` : ''}.
          </p>
        </section>

        <details className="block disclosure">
          <summary>Nastavení a tolerance</summary>
          <dl className="about">
            <dt>Model</dt>
            <dd>{data.sumo}, {data.setup.model}, krok {data.setup.stepS} s, seed {data.setup.seed}</dd>
            <dt>Vozidla</dt>
            <dd>Polohy z SUMO (--meso-interpolate-pos), zápis po 1 s, zjednodušené s chybou do 0,5 m.</dd>
            <dt>Silnice</dt>
            <dd>Test je přímý úsek s pevnými délkami. Na mapě leží na Velkomoravské se zúžením na mostě 35-147..1; nejde o model této silnice. {data.route.attribution}.</dd>
            <dt>Fronta</dt>
            <dd>Virtuální příjezdy při volném průjezdu minus odjezdy ze zúžení. Kolona: od zúžení proti směru po mezeru větší než 20 m.</dd>
            <dt>Tolerance</dt>
            <dd>Fronta ±1 vozidlo, vyprázdnění ± interval obsluhy a krok, čekání ± rozdíl diskrétní a spojité fronty a krok na vozidlo.</dd>
          </dl>
        </details>
      </aside>
    </>
  );
}
