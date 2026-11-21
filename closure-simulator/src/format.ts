import type { Day, Reason, Rule } from './types';

const one = new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const signed = new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });
const whole = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 });
const signedWhole = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0, signDisplay: 'exceptZero' });

export const fmt1 = (x: number) => one.format(x);
export const fmtSigned = (x: number) => signed.format(x);
export const fmtInt = (x: number) => whole.format(x);
export const fmtSignedInt = (x: number) => signedWhole.format(x);
export const fmtPct = (x: number) => `${signed.format(x)} %`;

export const WEEKDAYS = ['po', 'út', 'st', 'čt', 'pá', 'so', 'ne'];
export const WEEKDAYS_LONG = ['pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota', 'neděle'];

/** '2025-11-03' -> '3. 11.' (dates are already Europe/Prague calendar days) */
export function shortDate(iso: string, year = false) {
  const [y, m, d] = iso.split('-').map(Number);
  return year ? `${d}. ${m}. ${y}` : `${d}. ${m}.`;
}

export const dayLabel = (day: Day) => `${WEEKDAYS[day.dow]} ${shortDate(day.date)}`;

export const RULE_LABEL: Record<Rule, string> = {
  legacy: 'Chybějící čtvrthodiny jako nuly',
  complete: 'Jen úplná okna',
};

export const REASON_LABEL: Record<Reason, string> = {
  weekend: 'víkend',
  holiday: 'státní svátek',
  no_rows: 'bez záznamů',
  below_share: 'pod 60 % mediánu',
};

export const GROUP_LABEL = { pre: 'Před pracemi', works: 'Během prací' } as const;

/** Local label and UTC clock time of quarter i of a day. */
export function slotTimes(day: Day, i: number, labels: string[]) {
  const local = day.labels?.[i] ?? labels[i];
  const utc = new Date(Date.parse(day.firstUtc) + i * 900_000).toISOString().slice(11, 16);
  return { local, utc };
}

export const STATE_LABEL: Record<string, string> = {
  o: 'platné měření',
  z: 'zaznamenaná nula',
  m: 'chybí záznam',
  n: 'záznam bez hodnoty',
  d: 'duplicitní záznam (shodné hodnoty)',
  c: 'duplicitní záznam (rozporné hodnoty)',
  x: 'mimo výřez dat',
};
