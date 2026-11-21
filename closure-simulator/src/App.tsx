import { useEffect, useState } from 'react';
import type { Replay, Rule, WindowId } from './types';
import { RULE_LABEL, fmt1, fmtPct, fmtSigned, shortDate } from './format';
import { MapView } from './MapView';
import { ProfileChart } from './ProfileChart';
import { CoverageStrip } from './CoverageStrip';
import { DayCard } from './DayCard';
import { About } from './About';

const FOCUS_DATE = '2025-11-03';

export function App() {
  const [data, setData] = useState<Replay | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [siteId, setSiteId] = useState<string | null>(null);
  const [windowId, setWindowId] = useState<WindowId>('am');
  const [rule, setRule] = useState<Rule>('legacy');
  const [date, setDate] = useState(FOCUS_DATE);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/replay.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: Replay) => {
        setData(d);
        setSiteId(d.sites[0].id);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p className="boot error">Data nelze načíst ({error}). Spusťte „npm run data“.</p>;
  if (!data || !siteId) return <p className="boot">Načítám…</p>;
  const site = data.sites.find((s) => s.id === siteId)!;
  const r = data.summary[siteId][windowId][rule];
  const w = data.windows.find((x) => x.id === windowId)!;
  const legacy = data.summary[siteId][windowId].legacy;
  const pct = r.pct !== null ? fmtPct(r.pct) : r.abs !== null ? 'nedef.' : 'nedostupné';
  const pctClass = r.pct === null ? '' : r.pct > 0 ? 'up' : 'down';

  return (
    <div id="app">
      <main id="stage">
        <MapView data={data} selected={siteId} onSelect={setSiteId} windowId={windowId} rule={rule} />
      </main>

      <aside id="panel" aria-label="Ovládání">
        <header className="masthead">
          <p className="eyebrow">Olomouc · Velkomoravská 1+1 · od {shortDate(data.works.start, true)}</p>
          <h1>Provoz na 17. listopadu</h1>
        </header>

        <section className="block controls" aria-label="Výběr">
          <span id="l-site">Sčítač</span>
          <div className="segmented" role="radiogroup" aria-labelledby="l-site">
            {data.sites.map((s) => (
              <label key={s.id} data-testid={`station-${s.short}`}>
                <input type="radio" name="site" checked={s.id === siteId} onChange={() => setSiteId(s.id)} />
                <span>{s.short}</span>
              </label>
            ))}
          </div>
          <span id="l-window">Okno</span>
          <div className="segmented" role="radiogroup" aria-labelledby="l-window">
            {data.windows.map((x) => (
              <label key={x.id}>
                <input type="radio" name="window" checked={windowId === x.id} onChange={() => setWindowId(x.id)} />
                <span>{x.label}</span>
              </label>
            ))}
          </div>
          <span id="l-rule">Dny</span>
          <div className="segmented" role="radiogroup" aria-labelledby="l-rule">
            {(['legacy', 'complete'] as const).map((x) => (
              <label key={x}>
                <input type="radio" name="rule" checked={rule === x} onChange={() => setRule(x)} />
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
          <ProfileChart data={data} siteId={siteId} windowId={windowId} rule={rule} />
        </section>

        <section className="block" aria-labelledby="h-cov" id="coverage">
          <div className="block-head">
            <h2 id="h-cov">Úplnost měření</h2>
            <span className="meta">den × čtvrthodina</span>
          </div>
          <CoverageStrip data={data} site={site} windowId={windowId} rule={rule} selected={date} onSelect={setDate} />
          <DayCard data={data} site={site} windowId={windowId} rule={rule} date={date} />
        </section>

        <details className="block disclosure">
          <summary>Data a metodika</summary>
          <About data={data} />
        </details>
      </aside>
    </div>
  );
}
