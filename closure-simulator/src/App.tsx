import { type ReactNode, Suspense, lazy, useEffect, useRef, useState } from 'react';
import type { Bottleneck, Replay, Rule, WindowId } from './types';
import { RULE_LABEL, fmt1, fmtPct, fmtSigned, shortDate } from './format';
import { useJson } from './useJson';
import { TrafficView } from './traffic/TrafficView';

// Evidence screens load on first visit, so Doprava does not download deck.gl or Observable Plot.
const MapView = lazy(() => import('./MapView').then((m) => ({ default: m.MapView })));
const ProfileChart = lazy(() => import('./ProfileChart').then((m) => ({ default: m.ProfileChart })));
const CoverageStrip = lazy(() => import('./CoverageStrip').then((m) => ({ default: m.CoverageStrip })));
const DayCard = lazy(() => import('./DayCard').then((m) => ({ default: m.DayCard })));
const About = lazy(() => import('./About').then((m) => ({ default: m.About })));
const BottleneckView = lazy(() => import('./bottleneck/BottleneckView').then((m) => ({ default: m.BottleneckView })));
const NetworkView = lazy(() => import('./network/NetworkView').then((m) => ({ default: m.NetworkView })));
const Comparison = lazy(() => import('./Comparison').then((m) => ({ default: m.Comparison })));

const FOCUS_DATE = '2025-11-03';
type View = 'traffic' | 'replay' | 'bottleneck' | 'network' | 'comparison';
// the product screen first; the milestone screens are its inputs ("Podklady")
const VIEWS: { id: View; label: string; hash: string }[] = [
  { id: 'traffic', label: 'Doprava', hash: '#doprava' },
  { id: 'replay', label: 'Měření 2025', hash: '#mereni' },
  { id: 'bottleneck', label: 'Test zúžení', hash: '#test-zuzeni' },
  { id: 'comparison', label: 'Model vs. měření', hash: '#porovnani' },
  { id: 'network', label: 'Síť a senzory', hash: '#sit' },
];
const viewFromHash = (): View => VIEWS.find((v) => v.hash && v.hash === location.hash)?.id ?? 'traffic';

interface Selection {
  siteId: string;
  windowId: WindowId;
  rule: Rule;
  date: string;
}

export function App() {
  const [view, setView] = useState<View>(viewFromHash);
  const app = useRef<HTMLDivElement>(null);
  // On mobile the keyboard may shrink only the visual (not CSS layout) viewport.
  useEffect(() => {
    const screen = window.visualViewport, root = app.current;
    if (view !== 'traffic' || !screen || !root) return;
    const fit = () => {
      if (screen.scale === 1) root.style.setProperty('--planner-height', screen.height + 'px');
    };
    fit(); screen.addEventListener('resize', fit);
    return () => { screen.removeEventListener('resize', fit); root.style.removeProperty('--planner-height'); };
  }, [view]);
  useEffect(() => {
    const on = () => setView(viewFromHash());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const [replay, replayError] = useJson<Replay>('replay.json', view === 'replay');
  const [sources, setSources] = useState(false);
  const [sim, simError] = useJson<Bottleneck>('bottleneck.json', view === 'bottleneck');
  // the replay selection survives switching views
  const [selection, setSelection] = useState<Selection>({ siteId: '', windowId: 'am', rule: 'complete', date: FOCUS_DATE });
  const update = (patch: Partial<Selection>) => setSelection((s) => ({ ...s, ...patch }));

  const error = view === 'replay' ? replayError : view === 'bottleneck' ? simError : null;
  const loading = (view === 'replay' && !replay) || (view === 'bottleneck' && !sim);

  const href = (v: (typeof VIEWS)[number]) => v.hash || location.pathname;
  const inSources = view !== 'traffic';
  const tabs = (
    <nav className="views" aria-label="Pohled">
      <div className="segmented tabs">
        <a href={href(VIEWS[0])} aria-current={view === 'traffic' ? 'page' : undefined}>Doprava</a>
        <a href={href(VIEWS[1])} aria-current={inSources ? 'page' : undefined} aria-expanded={inSources || sources}
          onClick={(e) => { if (!inSources) { e.preventDefault(); setSources((s) => !s); } }}>Podklady</a>
      </div>
      {(inSources || sources) && (
        <div className="subtabs">
          {VIEWS.slice(1).map((v) => (
            <a key={v.id} href={href(v)} aria-current={view === v.id ? 'page' : undefined}>{v.label}</a>
          ))}
        </div>
      )}
    </nav>
  );

  return (
    <div id="app" ref={app} data-view={view}>
      <TrafficView active={view === 'traffic'} />
      <Suspense fallback={<p className="boot">Načítám…</p>}>{view === 'traffic' ? null : error ? (
        <div className="boot error">{tabs}<p>Data nelze načíst ({error}). Spusťte „npm run data“ a „npm run sim“.</p></div>
      ) : loading ? <p className="boot">Načítám…</p> : view === 'comparison' ? <Comparison tabs={tabs}/> : view === 'network' ? (
        <NetworkView
          header={
            <header className="masthead">
              {tabs}
              <p className="eyebrow">Podklady citywide modelu · M3</p>
              <h1>Síť a senzory</h1>
            </header>
          }
        />
      ) : view === 'replay' ? (
        <ReplayView data={replay!} sel={{ ...selection, siteId: selection.siteId || replay!.sites[0].id }} update={update} tabs={tabs} />
      ) : (
        <BottleneckView
          data={sim!}
          header={
            <header className="masthead">
              {tabs}
              <p className="eyebrow">Kontrola výpočetního jádra · syntetická trať · {sim!.sumo.replace('Eclipse SUMO sumo', 'SUMO')} · mezoskopický LTM</p>
              <h1>Test zúžení</h1>
            </header>
          }
        />
      )}</Suspense>
    </div>
  );
}

function ReplayView({ data, sel, update: set, tabs }: { data: Replay; sel: Selection; update: (p: Partial<Selection>) => void; tabs: ReactNode }) {
  const { siteId, windowId, rule, date } = sel;
  const site = data.sites.find((s) => s.id === siteId)!;
  const r = data.summary[siteId][windowId][rule];
  const w = data.windows.find((x) => x.id === windowId)!;
  const legacy = data.summary[siteId][windowId].legacy;
  const pct = r.pct !== null ? fmtPct(r.pct) : r.abs !== null ? 'nedef.' : 'nedostupné';
  const pctClass = r.pct === null ? '' : r.pct > 0 ? 'up' : 'down';

  return (
    <>
      <main id="stage">
        <MapView data={data} selected={siteId} onSelect={(id) => set({ siteId: id })} windowId={windowId} rule={rule} />
      </main>
      <aside id="panel" aria-label="Ovládání">
        <header className="masthead">
          {tabs}
          <p className="eyebrow">Olomouc · Velkomoravská 1+1 · od {shortDate(data.works.start, true)}</p>
          <h1>Provoz na 17. listopadu</h1>
        </header>

        <section className="block controls" aria-label="Výběr">
          <span id="l-site">Sčítač</span>
          <div className="segmented" role="radiogroup" aria-labelledby="l-site">
            {data.sites.map((s) => (
              <label key={s.id} data-testid={`station-${s.short}`}>
                <input type="radio" name="site" checked={s.id === siteId} onChange={() => set({ siteId: s.id })} />
                <span>{s.short}</span>
              </label>
            ))}
          </div>
          <span id="l-window">Okno</span>
          <div className="segmented" role="radiogroup" aria-labelledby="l-window">
            {data.windows.map((x) => (
              <label key={x.id}>
                <input type="radio" name="window" checked={windowId === x.id} onChange={() => set({ windowId: x.id })} />
                <span>{x.label}</span>
              </label>
            ))}
          </div>
          <span id="l-rule">Dny</span>
          <div className="segmented" role="radiogroup" aria-labelledby="l-rule">
            {(['legacy', 'complete'] as const).map((x) => (
              <label key={x}>
                <input type="radio" name="rule" checked={rule === x} onChange={() => set({ rule: x })} />
                <span>{RULE_LABEL[x]}</span>
              </label>
            ))}
          </div>
        </section>

        <section className="block" aria-labelledby="h-result" aria-live="polite">
          <div className="block-head">
            <h2 id="h-result">Vozidel za {w.id === 'day' ? 'den' : w.label}</h2>
            <span className="meta">průměr · oba směry</span>
          </div>
          <div className="kpis">
            <div className="kpi">
              <div className="kpi-label">Před</div>
              <div className="kpi-value" data-testid="pre-mean">{r.pre.mean === null ? 'nedostupné' : fmt1(r.pre.mean)}</div>
              <div className="kpi-sub"><span data-testid="pre-n">{r.pre.n}</span> dní</div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Během</div>
              <div className="kpi-value" data-testid="works-mean">{r.works.mean === null ? 'nedostupné' : fmt1(r.works.mean)}</div>
              <div className="kpi-sub"><span data-testid="works-n">{r.works.n}</span> dní</div>
            </div>
            <div className="kpi">
              <div className="kpi-label">Změna</div>
              <div className={`kpi-value ${pctClass}`} data-testid="pct-change">{pct}</div>
              <div className="kpi-sub" data-testid="abs-change">{r.abs === null ? 'nedostupné' : `${fmtSigned(r.abs)} voz.`}</div>
            </div>
          </div>
          <p className="note" data-testid="denominator">
            {rule === 'legacy'
              ? 'Chybějící čtvrthodina = 0.'
              : `Vyřazeno ${legacy.pre.n - r.pre.n} / ${legacy.works.n - r.works.n} dní s neúplným oknem.`}
          </p>
          {data.works.confounders.filter((c) => c.onSite).map((c) => (
            <p key={c.what} className="note warn" data-testid="confounder">
              Základ ovlivněn: {c.what}, {shortDate(c.from)}–{shortDate(c.to)}
            </p>
          ))}
          <ProfileChart data={data} siteId={siteId} windowId={windowId} rule={rule} />
        </section>

        <section className="block" aria-labelledby="h-cov" id="coverage">
          <div className="block-head">
            <h2 id="h-cov">Úplnost měření</h2>
            <span className="meta">den × čtvrthodina</span>
          </div>
          <CoverageStrip data={data} site={site} windowId={windowId} rule={rule} selected={date} onSelect={(d) => set({ date: d })} />
          <DayCard data={data} site={site} windowId={windowId} rule={rule} date={date} />
        </section>

        <details className="block disclosure">
          <summary>Data a metodika</summary>
          <About data={data} />
        </details>
      </aside>
    </>
  );
}
