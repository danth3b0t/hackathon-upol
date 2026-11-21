import type { Replay, Rule, Site, WindowId } from './types';
import { WEEKDAYS, fmtInt, shortDate, slotTimes } from './format';
import { inclusion } from './CoverageStrip';

interface Props {
  data: Replay;
  site: Site;
  windowId: WindowId;
  rule: Rule;
  date: string;
}

export function DayCard({ data, site, windowId, rule, date }: Props) {
  const day = data.days[site.id].find((d) => d.date === date);
  if (!day) return null;
  const inc = inclusion(day, windowId, rule);
  const label = (i: number) => (i < day.s.length ? slotTimes(day, i, data.profileLabels).local : '24:00');
  const usual = (i: number) => data.profiles[site.id].legacy.pre.v[data.profileLabels.indexOf(label(i))];

  return (
    <div className="day-card" data-testid="day-detail" aria-live="polite">
      <div className="block-head">
        <h3>{WEEKDAYS[day.dow]} {shortDate(day.date, true)} · {site.short}</h3>
        <span className="status" data-state={inc.included ? 'done' : 'off'} data-testid="day-status">{inc.text}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">Okno</th>
            <th scope="col">Čtvrthodin</th>
            <th scope="col">Vozidel</th>
          </tr>
        </thead>
        <tbody>
          {data.windows.map((x) => {
            const s = day.windows[x.id];
            const flags = [s.zero && `${s.zero}× nula`, s.null && `${s.null}× bez hodnoty`, s.dup && `${s.dup}× duplicita`].filter(Boolean);
            return (
              <tr key={x.id} className={x.id === windowId ? 'current' : ''} data-testid={`window-row-${x.id}`}>
                <th scope="row">{x.label}</th>
                <td className={s.complete ? '' : 'short'}>{s.present} / {s.expected}{flags.length > 0 && ` · ${flags.join(', ')}`}</td>
                <td>{fmtInt(s.sum)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {day.share !== null && day.rows > 0 && <p className="note">Den = {Math.round(day.share * 100)} % mediánu {fmtInt(day.group === 'pre' ? site.preMedian : site.baselineMedian)}, práh 60 %.</p>}
      {day.gaps.map((g) => (
        <p key={g.fromIdx} className="note" data-testid="gap">
          Chybí {g.from}–{label(g.fromIdx + g.count)} · {g.count} čtvrthodin
        </p>
      ))}
      {day.burst.map((i) => (
        <p key={i} className="note" data-testid="burst">
          <b>{label(i)} · {fmtInt(day.v[i]!)} voz.</b>, běžně {fmtInt(usual(i) ?? 0)}
        </p>
      ))}
    </div>
  );
}
