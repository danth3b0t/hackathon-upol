import type { Replay } from './types';
import { fmtInt, shortDate } from './format';

export function About({ data }: { data: Replay }) {
  const { source: s, works } = data;
  return (
    <dl className="about">
      <dt>Zdroj</dt>
      <dd>
        <a href={s.countsUrl}>Olomoucký kraj · EnCLOD</a>, {fmtInt(s.rowsUsed)} řádků, {shortDate(s.dates[0])}–{shortDate(s.dates[1], true)}
      </dd>
      <dt>Otisk</dt>
      <dd>
        <code title={s.rowsSha256}>{s.rowsSha256.slice(0, 12)}</code> {s.rowsSha256 === s.pinnedRowsSha256 ? '· ověřen' : '· NESOUHLASÍ'}
      </dd>
      <dt>Jednotka</dt>
      <dd>vozidla / 15 min, oba směry ({s.field})</dd>
      <dt>Čas</dt>
      <dd>UTC → Europe/Prague. Razítko = začátek čtvrthodiny (poskytovatel neuvádí).</dd>
      <dt>Dny</dt>
      <dd>Pracovní, bez 28. 10. a 17. 11. Práce od {shortDate(works.start)}</dd>
      <dt>Jako nuly</dt>
      <dd>Denní součet ≥ 60 % mediánu. Chybějící čtvrthodina = 0.</dd>
      <dt>Úplná okna</dt>
      <dd>Každá čtvrthodina okna má právě jeden záznam s hodnotou.</dd>
      <dt>Nuly</dt>
      <dd>Poskytovatel je neukládá ({s.zeroRowsInFile} z {fmtInt(s.rowsInFile)} řádků). Chybějící ≠ nula.</dd>
      <dt>Práce</dt>
      <dd>
        <a href={works.notice.url}>ŘSD, {shortDate(works.notice.published, true)}</a> · most {works.bridge.id}, {works.bridge.lengthM} m. Poloha závěru
        nezveřejněna, zákres přibližný.
      </dd>
      <dt>Souběh</dt>
      <dd>
        {works.confounders.map((c) => `${c.what} (${shortDate(c.from)}–${shortDate(c.to)})`).join('; ')}.{' '}
        <a href={works.events}>Události NDIC</a>
      </dd>
      <dt>Výklad</dt>
      <dd>Popisné srovnání, ne odhad účinku prací.</dd>
    </dl>
  );
}
