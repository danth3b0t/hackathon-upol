import type { KeyboardEvent } from 'react';
import type { Day, Replay, Rule, Site, WindowId } from './types';
import { REASON_LABEL, STATE_LABEL, dayLabel, fmtInt, shortDate } from './format';
import { GROUP_COLOR } from './ProfileChart';

interface Props {
  data: Replay;
  site: Site;
  windowId: WindowId;
  rule: Rule;
  selected: string;
  onSelect: (date: string) => void;
}

// 'b' marks a likely delayed batch; quarters outside the extract ('x') are left blank
const COLOR: Record<string, string> = { o: '#b4cbe6', z: '#0b5cad', m: '#e5766c', n: '#7c3aed', d: '#e0a100', c: '#955600', b: '#17212b' };
const OPTIONAL = ['z', 'n', 'd', 'c'] as const;

const CELL = 3;
const ROW = 6;
const LEFT = 38;
const TOP = 14;
const COLS = 100; // longest local day (clocks go back)
const WIDTH = LEFT + COLS * CELL + 22;

export function inclusion(day: Day, windowId: WindowId, rule: Rule) {
  if (!day.legacy) return { included: false, text: REASON_LABEL[day.reason!] };
  if (rule === 'complete' && !day.windows[windowId].complete) return { included: false, text: 'neúplné okno' };
  return { included: true, text: 'započten' };
}

function runs(day: Day) {
  const burst = new Set(day.burst);
  const out: { start: number; len: number; key: string }[] = [];
  for (let i = 0; i < day.s.length; i++) {
    const key = burst.has(i) ? 'b' : day.s[i];
    const last = out[out.length - 1];
    if (last && last.key === key) last.len++;
    else out.push({ start: i, len: 1, key });
  }
  return out.filter((r) => r.key !== 'x');
}

export function CoverageStrip({ data, site, windowId, rule, selected, onSelect }: Props) {
  const days = data.days[site.id];
  const w = data.windows.find((x) => x.id === windowId)!;
  const height = TOP + days.length * ROW + 2;
  const firstWorks = days.findIndex((d) => d.group === 'works');

  const key = (e: KeyboardEvent, i: number) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step || !days[i + step]) return;
    e.preventDefault();
    onSelect(days[i + step].date);
    (e.currentTarget.parentElement?.children[i + step] as SVGElement | undefined)?.focus();
  };

  return (
    <div className="coverage">
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        role="group"
        aria-label={`Úplnost měření, ${site.name}, ${shortDate(days[0].date)}–${shortDate(days[days.length - 1].date, true)}`}
      >
        {[0, 6, 12, 18, 24].map((h) => (
          <text key={h} x={LEFT + h * 4 * CELL} y={8} className="axis" textAnchor="middle">{h}</text>
        ))}
        <g>
          {days.map((day, r) => {
            const inc = inclusion(day, windowId, rule);
            const isSel = day.date === selected;
            const ws = day.windows[windowId];
            return (
              <g
                key={day.date}
                transform={`translate(0, ${TOP + r * ROW})`}
                className={`row${inc.included ? '' : ' out'}${isSel ? ' selected' : ''}`}
                role="button"
                tabIndex={isSel ? 0 : -1}
                aria-pressed={isSel}
                aria-label={`${dayLabel(day)}: ${inc.text}, ${w.label} ${ws.present} z ${ws.expected} čtvrthodin`}
                data-testid={`strip-row-${day.date}`}
                onClick={() => onSelect(day.date)}
                onKeyDown={(e) => key(e, r)}
              >
                <title>{`${dayLabel(day)} · ${inc.text}`}</title>
                <rect x={0} y={0} width={WIDTH} height={ROW} className="hit" />
                {(day.dow === 0 || isSel) && <text x={LEFT - 5} y={ROW - 0.5} className="axis" textAnchor="end">{shortDate(day.date)}</text>}
                <rect x={LEFT} y={0.5} width={day.s.length * CELL} height={ROW - 1} className="track" />
                {runs(day).map((run) => (
                  <rect key={run.start} x={LEFT + run.start * CELL} y={0.5} width={run.len * CELL} height={ROW - 1} fill={COLOR[run.key]} className="cells" />
                ))}
                {inc.included && <circle cx={LEFT + COLS * CELL + 9} cy={ROW / 2} r={1.8} fill={GROUP_COLOR[day.group]} />}
                {isSel && <rect x={LEFT - 1} y={-0.5} width={COLS * CELL + 2} height={ROW + 1} className="outline" />}
              </g>
            );
          })}
        </g>
        {firstWorks > 0 && <line x1={LEFT - 4} x2={LEFT + COLS * CELL + 14} y1={TOP + firstWorks * ROW - 0.5} y2={TOP + firstWorks * ROW - 0.5} className="works-start" />}
        {w.id !== 'day' && (
          <rect x={LEFT + w.start * 4 * CELL - 0.5} y={TOP - 2} width={(w.end - w.start) * 4 * CELL + 1} height={days.length * ROW + 3} className="window-band" />
        )}
      </svg>
      <ul className="key" aria-label="Legenda">
        <li data-testid="legend-state-o"><i style={{ background: COLOR.o }} />měření <b>{fmtInt(site.stateCounts.o)}</b></li>
        <li data-testid="legend-state-m"><i style={{ background: COLOR.m }} />chybí <b>{fmtInt(site.stateCounts.m)}</b></li>
        <li><i style={{ background: COLOR.b }} />dávka po výpadku <b>{site.bursts.length}</b></li>
        {OPTIONAL.filter((c) => site.stateCounts[c] > 0).map((c) => (
          <li key={c} data-testid={`legend-state-${c}`}><i style={{ background: COLOR[c] }} />{STATE_LABEL[c]} <b>{fmtInt(site.stateCounts[c])}</b></li>
        ))}
        <li><i className="round" style={{ background: GROUP_COLOR.works }} />započtený den</li>
      </ul>
    </div>
  );
}
