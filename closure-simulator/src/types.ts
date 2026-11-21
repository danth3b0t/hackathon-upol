export type WindowId = 'am' | 'mid' | 'day';
export type Rule = 'legacy' | 'complete';
export type Group = 'pre' | 'works';
/** o observed, z explicit zero, m missing, n null value, d identical duplicate, c conflicting duplicate, x outside the extract */
export type SlotState = 'o' | 'z' | 'm' | 'n' | 'd' | 'c' | 'x';
export type Reason = 'weekend' | 'holiday' | 'no_rows' | 'below_share';

export interface Side {
  mean: number | null;
  n: number;
  dates: string[];
}

export interface Result {
  pre: Side;
  works: Side;
  abs: number | null;
  pct: number | null;
}

export interface WindowStat {
  expected: number;
  present: number;
  missing: number;
  outside: number;
  zero: number;
  null: number;
  dup: number;
  sum: number;
  complete: boolean;
}

export interface Gap {
  from: string;
  fromIdx: number;
  count: number;
  next: { date: string; label: string; value: number } | null;
}

export interface Day {
  date: string;
  dow: number;
  group: Group;
  holiday: string | null;
  rows: number;
  total: number;
  share: number | null;
  legacy: boolean;
  reason: Reason | null;
  windows: Record<WindowId, WindowStat>;
  firstUtc: string;
  labels: string[] | null;
  v: (number | null)[];
  s: string;
  dups: { i: number; values: (number | null)[] }[];
  burst: number[];
  gaps: Gap[];
}

export interface Site {
  id: string;
  name: string;
  short: string;
  lon: number;
  lat: number;
  preMedian: number;
  baselineMedian: number;
  stateCounts: Record<SlotState, number>;
  bursts: { date: string; label: string; value: number; legacy: boolean }[];
}

export interface TimeWindow {
  id: WindowId;
  label: string;
  start: number;
  end: number;
}

export interface Works {
  title: string;
  start: string;
  plannedEnd: string;
  regime: string;
  closedExit: string;
  detour: string;
  notice: { url: string; published: string; publisher: string };
  bridge: { id: string; lengthM: number; start: [number, number]; end: [number, number]; register: string };
  approximate: string;
}

export interface Source {
  provider: string;
  layer: string;
  layerInternalName: string;
  countsUrl: string;
  profilesUrl: string;
  inputFile: string;
  fileSha256: string;
  matchesSharedSnapshot: boolean;
  rowsSha256: string;
  pinnedRowsSha256: string;
  rowsInFile: number;
  rowsUsed: number;
  zeroRowsInFile: number;
  nullRowsInFile: number;
  extractUtc: [string, string];
  dates: [string, string];
  recordSpanUtc: Record<string, [string, string]>;
  field: string;
  unit: string;
}

export interface Check {
  id: 'peak' | 'clearMin' | 'vehHours' | 'storageMax' | 'fullMin' | 'bnRatePerMin' | 'upstreamPeak';
  engine: number;
  reference: number;
  tolerance: number;
  relation: '±' | '<';
  ok: boolean;
}

/** [seconds, vehicles] change points */
export type Steps = [number, number][];

export interface QueueResult {
  series: Steps;
  peak: number;
  clearMin: number;
  vehHours: number;
}

export interface Scenario {
  command: string;
  freeFlowS: Record<string, number>;
  maxDepartDelayS: number;
  vehiclesArrived: number;
  edges: { id: string; startM: number; lengthM: number; storage: number; servicePerMin: number | null }[];
  endS: number;
  bottleneck: QueueResult;
  total?: QueueResult;
  storage?: { series: Steps; max: number; capacity: number; fullMin: number | null };
  bnRatePerMin?: number;
  checks: Check[];
}

export type ScenarioId = 'bottleneck' | 'spill_finite' | 'spill_long';
export type Trips = Record<ScenarioId, number[][]>;

export interface Bottleneck {
  sumo: string;
  setup: {
    arrivalsPerMin: number;
    arrivalMin: number;
    vehicles: number;
    servicePerMin: number;
    exitServicePerMin: number;
    stepS: number;
    speedMs: number;
    vehLengthWithGapM: number;
    seed: number;
    model: string;
  };
  reference: Record<'bottleneck' | 'total', QueueResult>;
  route: { coordinates: [number, number][]; m: number[]; bridgeDistanceM: number; attribution: string; source: string; retrieved: string };
  scenarios: Record<ScenarioId, Scenario>;
}

export interface Replay {
  sites: Site[];
  windows: TimeWindow[];
  works: Works;
  summary: Record<string, Record<WindowId, Record<Rule, Result>>>;
  profileLabels: string[];
  profiles: Record<string, Record<Rule, Record<Group, { v: (number | null)[]; n: number[] }>>>;
  days: Record<string, Day[]>;
  source: Source;
}
