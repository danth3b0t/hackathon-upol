import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import type { ScenarioResult, ScenarioStatus, Traffic } from '../types';
import { useJson } from '../useJson';
import { useNetwork } from '../map/network';
import { fmtInt, fmtSigned, fmtSignedInt } from '../format';
import { TrafficMap, type ColorMode, type EdgeReading, type RoadFocus } from './TrafficMap';
import { indexSegments, roadName, type Road } from './segments';
import { getScenario, runnerAvailable, startScenario } from './api';
import './traffic.css';

const clock = (h: number) => String(h).padStart(2, '0') + ':00';
const interval = (a: number, b: number) => clock(a) + '–' + clock(b);
const windowFor = (h: number): [number, number] => [Math.max(0, h - 1), Math.min(24, h + 2)];
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('cs').trim();
const pageSize = 12;
// 1 cesta, 2–4 cesty, 0 or 5+ cest
const plural = (n: number, one: string, few: string, many: string) => n === 1 ? one : n >= 2 && n <= 4 ? few : many;

/** Trips the closure run never inserted, or teleported past a blockage, drop out of its vehicle-hours total. */
function quality(result: ScenarioResult) {
  const r = result.report;
  if (!r) return null;
  const lost = r.departOnClosed + r.noDetour, jumps = Math.max(0, r.teleports.closure - r.teleports.base);
  const parts = [
    lost ? `${fmtInt(lost)} ${plural(lost,'cesta','cesty','cest')} v modelu vůbec ${plural(lost,'nezačala','nezačaly','nezačalo')}` : '',
    jumps ? `model přesunul ${fmtInt(jumps)} ${plural(jumps,'vozidlo','vozidla','vozidel')} přes zablokované místo (teleport)` : '',
  ].filter(Boolean).join(' a ');
  return { report: r, warning: parts && parts[0].toUpperCase() + parts.slice(1) + ' – součet času nelze vykládat jako úsporu.',
    // older runners do not report the paired run on the closed edges
    unused: !!r.exposure && Object.values(r.exposure).every(row => row.every(x => x === 0)) };
}

export function TrafficView({ active }: { active: boolean }) {
  const [base, baseError] = useJson<Traffic>('traffic/base.json', active);
  const [network, netError] = useNetwork(active);
  const [hour, setHour] = useState(7);
  const [closed, setClosed] = useState(new Set<string>());
  const [mode, setMode] = useState<ColorMode>('delay');
  const [result, setResult] = useState<ScenarioResult | null>(null);
  const [job, setJob] = useState<ScenarioStatus | null>(null);
  const [pending, setPending] = useState<[number, number] | null>(null);
  const [error, setError] = useState('');
  const [runner, setRunner] = useState<boolean | null>(null);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(pageSize);
  const [focus, setFocus] = useState<RoadFocus | null>(null);
  const [picked, setPicked] = useState<Road | null>(null);
  const generation = useRef(0);
  const searchInput = useRef<HTMLInputElement>(null);
  const choices = useRef<HTMLDivElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!active || runner !== null) return;
    let current = true;
    void runnerAvailable().then(value => { if (current) setRunner(value); });
    return () => { current = false; };
  }, [active, runner]);
  useEffect(() => () => { generation.current++; }, []);
  useEffect(() => {
    if (picked) confirm.current?.focus();
  }, [picked]);

  const segments = useMemo(() => indexSegments(network), [network]);
  const roads = segments.byId;
  const search = useMemo(() => [...roads.values()].filter(r => segments.sectionId(r.properties.id) === r.properties.id)
    .map(r => ({ r, name: fold(roadName(r)) })).sort((a,b) => a.name.localeCompare(b.name, 'cs')), [segments, roads]);
  const term = fold(query);
  const matches = useMemo(() => term ? search.filter(s => s.name.includes(term)).map(s => s.r) : [], [search, term]);

  const within = !!result?.meta.hours.includes(hour);
  const shown = within ? result : base;
  const mapMode = within ? mode : 'delay';
  const readings = useMemo(() => {
    const values = new Map<string, EdgeReading>();
    if (!shown) return values;
    const k = shown.meta.hours.indexOf(hour);
    shown.edges.forEach((id,i) => {
      const speed = shown.speed[i][k];
      values.set(id, { flow: shown.flow[i][k], speed, ratio: speed === null ? null : shown.freeSpeed[i] / Math.max(.1, speed),
        change: within ? result!.delta.flow[i][k] : 0 });
    });
    return values;
  }, [shown, within, hour, result]);

  function edit(next: Set<string>) {
    generation.current++;
    setPending(null); setJob(null); setError(''); setResult(null); setClosed(next);
    setPicked(null); setFocus(null); setQuery('');
  }
  function toggle(id: string) {
    if (!roads.has(id)) return;
    const next = new Set(closed);
    for (const r of segments.section(id)) {
      if (closed.has(id)) next.delete(r.properties.id); else next.add(r.properties.id);
    }
    edit(next);
  }
  function choose(r: Road) {
    setPicked(r); setFocus({ roads: segments.section(r.properties.id), highlight: true });
  }
  function browse(e: KeyboardEvent, index: number) {
    const buttons = choices.current?.querySelectorAll('button');
    if (!buttons?.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = index + (e.key === 'ArrowDown' ? 1 : -1);
      if (next < 0) searchInput.current?.focus();
      else buttons[Math.max(0,Math.min(next, buttons.length-1))].focus();
    }
    if (e.key === 'Enter' && index === -1) { e.preventDefault(); buttons[0].click(); }
  }
  async function recompute() {
    const gen = ++generation.current, window = windowFor(hour);
    setPending(window); setError(''); setJob(null);
    try {
      const started = await startScenario([...closed].sort(), window);
      if (generation.current !== gen) return;
      setJob(started);
      while (generation.current === gen) {
        const s = await getScenario(started.id);
        if (gen !== generation.current) return;
        if (s.status === 'error') throw new Error(s.error || 'Výpočet se nezdařil.');
        if (s.status === 'done') {
          if (!s.delta || !s.meta || s.meta.runId !== base?.meta.runId) throw new Error('Výsledek neodpovídá načtenému modelu. Obnovte stránku.');
          setResult(s as ScenarioResult); setMode('change');
          // nothing to divert: frame the closure, not citywide differences
          const affected = new Set([...closed, ...(quality(s as ScenarioResult)?.unused ? [] : s.delta.affected.map(a => a.edge))]);
          setFocus({ roads: [...affected].flatMap(id => roads.get(id) ?? []) });
          break;
        }
        setJob(s);
        await new Promise(resolve => setTimeout(resolve, 800));
      }
    } catch (e) { if (gen === generation.current) setError((e as Error).message); }
    finally { if (gen === generation.current) setPending(null); }
  }

  // Keep the in-memory plan and any pending request, not a hidden second WebGL map.
  if (!active) return null;
  if (baseError || netError || !base || !network) return <main className="boot" role="status">
    {baseError || netError ? 'Mapu nelze načíst: ' + (baseError || netError) : 'Načítám dopravu v Olomouci…'} <a href="#sit">Síť a senzory</a>
  </main>;

  const list = [...new Set([...closed].map(segments.sectionId))];
  const flows = [...closed].flatMap(id => readings.get(id)?.flow ?? []);
  const period = interval(...(pending ?? windowFor(hour)));
  const model = (base.meta.calibrated ? 'kalibrováno' : 'nekalibrováno') + (base.meta.demand === 'placeholder' ? ' · zástupná poptávka' : '');
  const mapLabel = within ? (mode === 'change' ? 'Rozdíl proti jízdě bez uzavírky' : 'Provoz s uzavírkou') : 'Provoz bez uzavírky';
  const status = pending ? (job?.status === 'queued' ? 'Ve frontě' : job?.status === 'running' ? 'Počítám objížďky' : 'Načítám výpočet') + ' · ' + period
    : error ? 'Výpočet se nezdařil: ' + error : result ? 'Hotovo' : '';
  const roadText = (r: Road, directed = false) => {
    const { direction, extent } = segments.describe(r, directed);
    return <span className="segment-text"><strong>{roadName(r)}</strong> · {direction}<small>{extent}</small></span>;
  };
  const resetPicker = () => { setPicked(null); setFocus(null); setQuery(''); };
  const checked = result && quality(result);

  return <>
    <button type="button" className="planner-skip" onClick={() => searchInput.current?.focus()}>Přejít na výběr úseku</button>
    <main id="stage">
      <TrafficMap roads={network} segments={segments} state={readings} closed={closed} mode={mapMode} onToggle={toggle} focus={focus} mapLabel={mapLabel}
        closureLabel={result ? (within ? 'Vypočtená uzavírka' : 'Uzavírka mimo tuto hodinu') : 'Návrh uzavírky'} />
    </main>
    <aside id="panel" aria-label="Plánování uzavírek">
      <header className="planner-head">
        <h1>Uzavírky v Olomouci</h1>
        <details className="source-menu"><summary>Podklady</summary><nav aria-label="Podklady">
          <a href="#porovnani">Model vs. měření</a><a href="#mereni">Měření 2025</a><a href="#test-zuzeni">Test zúžení</a><a href="#sit">Síť a senzory</a>
        </nav></details>
      </header>
      <section className="time-strip">
        <div><label htmlFor="sim-hour">Mapa · pracovní den</label><output htmlFor="sim-hour" data-testid="hour">{interval(hour,hour+1)}</output></div>
        <input id="sim-hour" type="range" min="0" max="23" step="1" value={hour} aria-label="Hodina simulace"
          aria-valuetext={interval(hour,hour+1)} onChange={e => setHour(+e.target.value)} />
        <div className="ticks" aria-hidden="true"><span>0 h</span><span>6</span><span>12</span><span>18</span><span>23 h</span></div>
      </section>
      <section className="planner-body" aria-label="Výběr uzavírek">
        <h2 tabIndex={-1} ref={heading}>{!list.length ? 'Kde bude uzavírka?' : result ? 'Vypočtená uzavírka' : 'Návrh uzavírky'}</h2>
        {!list.length && <p className="guide">Vyberte úsek v mapě nebo podle názvu ulice.</p>}
        <div onKeyDown={e => { if (e.key === 'Escape') { resetPicker(); searchInput.current?.focus(); } }}>
          <label className="road-search"><input ref={searchInput} type="search" aria-label="Najít ulici" placeholder="Najít ulici…" value={query}
            onChange={e => { setQuery(e.target.value); setLimit(pageSize); setPicked(null); setFocus(null); }}
            onKeyDown={e => browse(e, -1)} /></label>
          {!picked && term && <div className="search-hits" ref={choices}>
            <p className="guide">{matches.length ? 'Vyberte úsek · nalezeno: ' + matches.length : 'Ulice nenalezena.'}</p>
            {matches.slice(0,limit).map((r, i) => <button key={r.properties.id} title={'Úsek ' + r.properties.id} onClick={() => choose(r)} onKeyDown={e => browse(e,i)}>
              {roadText(r)}</button>)}
            {matches.length > limit && <button onKeyDown={e => browse(e,limit)} onClick={() => {
              setLimit(limit+pageSize); requestAnimationFrame(() => choices.current?.querySelectorAll('button')[limit]?.focus());
            }}>Další úseky</button>}
          </div>}
          {picked && <div className="pick-card">{roadText(picked)}
            <small className="segment-id">ID v síti: {segments.section(picked.properties.id).map(r => r.properties.id).join(', ')}</small>
            <div><button ref={confirm} className="btn" onClick={() => { toggle(picked.properties.id); heading.current?.focus(); }}>
              {closed.has(picked.properties.id) ? 'Otevřít úsek' : 'Uzavřít úsek'}</button>
            <button className="reset-plan" onClick={() => { setPicked(null); setFocus(null); searchInput.current?.focus(); }}>Zpět k výběru</button></div></div>}
        </div>
        <ul className="closure-rows" data-testid="closed-list">
          {list.map(id => <li key={id}><button className="road-link" title="Ukázat úsek na mapě"
            onClick={() => setFocus({ roads: segments.section(id), highlight: true })}>{roadText(roads.get(id)!)}</button>
            <button className="remove-road" onClick={() => { toggle(id); heading.current?.focus(); }} aria-label={'Otevřít ' + roadName(roads.get(id)!) + ' · ' + segments.describe(roads.get(id)!).extent}>Odebrat</button></li>)}
        </ul>
        {!!list.length && <>
          {!result && <p className="guide" data-testid="displaced">Mapa zatím bez uzavírky. {flows.length === closed.size
            ? <>Nejvyšší intenzita ve výběru: <b>{fmtInt(Math.max(...flows))} voz/h</b> v jednom směru.</>
            : 'Intenzita není pro celý výběr dostupná.'}</p>}
          {result && !within && <p className="guide">Mimo vypočtené okno. Mapa ukazuje provoz bez uzavírky.</p>}
          {(!within || pending) && <button type="button" className="run-button" data-testid="recompute" onClick={recompute} disabled={!!pending || runner !== true}>
            {pending ? 'Probíhá výpočet' : 'Spočítat dopad'} <span>{period}</span></button>}
          {pending && <progress aria-label="Průběh výpočtu" max={1} value={job?.progress} />}
          {runner === false && <div className="guide"><p role="status">Výpočetní služba není dostupná. Návrh lze upravovat.</p>
            <button className="reset-plan" onClick={() => setRunner(null)}>Znovu ověřit dostupnost</button></div>}
        </>}
        <p className={'run-status' + (error ? ' warn' : '')} role="status" data-testid="run-status">{status}</p>
      </section>
      {result && <section className="scenario-out" aria-label="Dopad uzavírky">
        <h2>Dopad uzavírky · {interval(...result.window)}</h2>
        <p className="guide">Model: {model}. Rozdíl proti výpočtu stejného okna bez uzavírky, včetně dojezdu cest.</p>
        {checked?.unused && <p className="guide" data-testid="exposure">Na uzavřených úsecích v modelu v tomto okně nic nejelo.</p>}
        <div className="out-figures">{checked?.warning
          ? <p className="out-warning" data-testid="kpi-warning">{checked.warning}</p>
          : <div><b data-testid="kpi-vehhours">{fmtSigned(result.delta.vehHours)} <small>voz·h</small></b><span>Změna času všech vozidel</span></div>}
          <div><b data-testid="kpi-unfinished">{fmtSignedInt(result.delta.unfinished)}</b><span>Změna počtu nedojetých cest</span></div></div>
        {checked && <p className="guide" data-testid="quality">Kvalita výpočtu: teleporty {fmtInt(checked.report.teleports.closure)} (bez
          uzavírky {fmtInt(checked.report.teleports.base)}) · cesty bez objížďky {fmtInt(checked.report.noDetour)} · start na uzavřeném
          úseku {fmtInt(checked.report.departOnClosed)}</p>}
        {within && <div className="segmented" role="radiogroup" aria-label="Zobrazení mapy">
          {(['delay','change'] as const).map(m => <label key={m}><input type="radio" checked={mode === m} onChange={() => setMode(m)} name="map-layer"/>
            <span>{m === 'delay' ? 'Provoz' : 'Změna'}</span></label>)}</div>}
        {result.delta.affected.length > 0 && <details className="affected"><summary>Největší změny intenzity</summary>
          <p className="guide">Průměr za {interval(...result.window)} · voz/h v jednom směru</p>
          <ol data-testid="affected">{result.delta.affected.map(a => {
            const r = roads.get(a.edge);
            return <li key={a.edge}><button disabled={!r} onClick={() => r && setFocus({ roads: [r], highlight: true })} title={'Úsek ' + a.edge}>
              {r ? roadText(r,true) : (a.name || 'Silniční úsek ' + a.edge)} <b>{fmtSignedInt(a.dFlow)}</b></button></li>;
          })}</ol></details>}
        <button className="reset-plan" onClick={() => { edit(new Set()); heading.current?.focus(); }}>Nový scénář</button>
      </section>}
      {!result && <footer className="model-line">Model dopravy · {model}</footer>}
    </aside>
  </>;
}
