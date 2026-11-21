import { useEffect, useMemo, useRef, useState } from 'react';
import * as Plot from '@observablehq/plot';
import type { Group, Replay, Rule, WindowId } from './types';
import { fmt1 } from './format';

interface Props {
  data: Replay;
  siteId: string;
  windowId: WindowId;
  rule: Rule;
}

export const GROUP_COLOR: Record<Group, string> = { pre: '#8a96a3', works: '#0b5cad' };
const GROUP_NAME: Record<Group, string> = { pre: 'Před', works: 'Během' };
const GROUPS: Group[] = ['pre', 'works'];
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function ProfileChart({ data, siteId, windowId, rule }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(360);

  // One y scale for both sites and both rules, so switching never rescales the curves.
  const yMax = useMemo(() => {
    let m = 0;
    for (const site of Object.values(data.profiles))
      for (const r of Object.values(site)) for (const g of Object.values(r)) for (const v of g.v) if (v !== null && v > m) m = v;
    return Math.ceil(m / 100) * 100;
  }, [data]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const prof = data.profiles[siteId][rule];
  const w = data.windows.find((x) => x.id === windowId)!;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const rows = GROUPS.flatMap((g) => prof[g].v.map((v, i) => ({ t: i * 15, v, n: prof[g].n[i], group: GROUP_NAME[g] })));
    // step-after draws quarter i over [t, t + 15); repeat the last value at 24:00 to close the final step
    const line = [...rows, ...GROUPS.map((g) => ({ t: 1440, v: prof[g].v[95], n: prof[g].n[95], group: GROUP_NAME[g] }))];
    const plot = Plot.plot({
      width,
      height: 190,
      marginLeft: 32,
      marginRight: 8,
      marginTop: 22,
      marginBottom: 22,
      style: { fontSize: '11px', color: '#5f6b76', overflow: 'visible' },
      x: { domain: [0, 1440], ticks: [0, 360, 720, 1080, 1440], tickFormat: (m: number) => String(m / 60), tickSize: 3, label: null },
      y: { domain: [0, yMax], ticks: 4, tickSize: 0, grid: true, label: 'voz. / 15 min', labelArrow: 'none' },
      color: { domain: GROUPS.map((g) => GROUP_NAME[g]), range: GROUPS.map((g) => GROUP_COLOR[g]) },
      marks: [
        w.id === 'day' ? null : Plot.rect([w], { x1: w.start * 60, x2: w.end * 60, y1: 0, y2: yMax, fill: '#e8f0fa' }),
        Plot.lineY(line, { x: 't', y: 'v', stroke: 'group', curve: 'step-after', strokeWidth: 1.5 }),
        Plot.tip(
          rows,
          Plot.pointerX({
            x: (d) => d.t + 7.5,
            y: 'v',
            stroke: 'group',
            title: (d) => `${d.group} · ${hhmm(d.t)}\n${d.v === null ? 'bez měření' : `${fmt1(d.v)} voz.`} · ${d.n} dní`,
          }),
        ),
      ],
    });
    el.replaceChildren(plot);
    return () => plot.remove();
  }, [prof, w, width, yMax]);

  // days behind each quarter-hour mean
  const days = (g: Group) => {
    const ns = prof[g].n.filter((_, i) => prof[g].v[i] !== null);
    if (!ns.length) return '0 dní';
    const lo = Math.min(...ns);
    const hi = Math.max(...ns);
    return `${lo === hi ? lo : `${lo}–${hi}`} dní`;
  };

  return (
    <figure className="chart-figure">
      <div ref={ref} className="chart" data-testid="profile-chart" role="img" aria-label="Průměrný pracovní den po čtvrthodinách" />
      <figcaption className="series">
        {GROUPS.map((g) => (
          <span key={g} data-testid={`legend-${g}`}>
            <i style={{ background: GROUP_COLOR[g] }} aria-hidden="true" />
            {GROUP_NAME[g]} · {days(g)}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
