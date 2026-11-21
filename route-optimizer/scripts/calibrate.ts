/**
 * Calibrate demand against measured weekday counts (stations with role "calibration": EnCLOD + Invipo).
 *   0. Level: one factor k on the prior, fitted to 07–08 counts. Vodafone sees net changes in presence per
 *      hour, so it misses short and chained trips; k measures gross car trips at the detectors / Vodafone-based
 *      trips and is reported, not assumed.
 *   1. 07–08: adjust individual OD cells of k·prior (Vodafone trip ends, census expansion, survey car shares,
 *      gravity distribution) towards the counts, re-assigning (user equilibrium) between rounds.
 *      Each cell stays within [k·prior/3, 3·k·prior].
 *   2. Every hour: demand(h) = am(h) · OD + pm(h) · ODᵀ (return direction), am/pm ≥ 0 fitted to that hour's counts.
 * Held-out stations (role "validation": ŘSD census 2025, Telraam) are only reported.
 * Writes od, meta.hours and meta.calibration into public/data/olomouc.json.  Run: npm run calibrate
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { solve, type OriginDemand, type Tracker } from '../src/assignment.ts';
import { geh, loadingPairs, modelled, priorCells, stationEdges, toDemand, toNetwork, type CityData, type HourFactor, type JunctionSettings } from '../src/data.ts';

const dataArg = process.argv.indexOf('--data');  // benchmark another data bundle (dry runs only)
const path = dataArg > 0 ? new URL(process.argv[dataArg + 1], 'file://') : new URL('../public/data/olomouc.json', import.meta.url);
const data: CityData = JSON.parse(readFileSync(path, 'utf8'));
// Model variant: junction model (null = no turn table, BPR only) and the weight of city-model link volumes as
// targets next to the counts (0 = counts only). Chosen by scripts/benchmark.sh on cross-validation only; the
// selected variant is read from docs/calibration-benchmark.json unless --variant '{...}' is given.
interface Variant {
  junctions: JunctionSettings | null; modelWeight: number;
  /** 'spiess': free factor per zone pair; 'factors': origin × destination factor per zone, ridge towards the prior */
  estimator?: 'spiess' | 'factors';
}
const arg = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const BENCH = new URL('../docs/calibration-benchmark.json', import.meta.url);
const variant: Variant = arg('--variant') ? JSON.parse(arg('--variant')!)
  : existsSync(BENCH) ? JSON.parse(readFileSync(BENCH, 'utf8')).selected : { junctions: null, modelWeight: 0 };
const DRY = process.argv.includes('--dry');
if (dataArg > 0 && !DRY) throw new Error('--data is for --dry benchmark runs only');
data.meta.junctions = variant.junctions ?? undefined;
const net = toNetwork(data, variant.junctions ?? undefined);
const S = data.stations;
console.log('variant', JSON.stringify(variant));
const ASSIGN = { mode: 'ue' as const, maxIterations: 40, targetGap: 1e-3 };
const MAX_FACTOR = 3;
const PEAK = 7;

const idx = (role: string, h: number) => S.flatMap((s, k) => (s.role === role && s.hourly[h] != null ? [k] : []));
// 95 % Wilson interval of a share (k of n): with a few dozen stations the share of GEH < 5 is uncertain by ±15–20 points.
const wilson = (k: number, n: number) => {
  if (!n) return [0, 0];
  const z = 1.96, p = k / n, c = (p + (z * z) / (2 * n)) / (1 + (z * z) / n);
  const h = (z / (1 + (z * z) / n)) * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [+(c - h).toFixed(2), +(c + h).toFixed(2)];
};
const fit = (model: number[], ks: number[], h: number) => {
  const g = ks.map((k) => geh(model[k], S[k].hourly[h]!));
  const under5 = g.filter((x) => x < 5).length;
  return { n: ks.length, gehUnder5: under5, gehUnder5ci95: wilson(under5, ks.length), gehUnder10: g.filter((x) => x < 10).length,
    medianGeh: +([...g].sort((a, b) => a - b)[Math.floor(g.length / 2)] ?? 0).toFixed(1) };
};
const modelAll = (flows: Float64Array) => S.map((s) => modelled(s, flows));
// City-model links are targets only away from stations that are held out: the city model was itself calibrated to
// counts, so a model link next to a held-out junction would leak that junction's count into the fit.
const BLACKOUT_M = 600;
const metres = (a: number, b: number) => Math.hypot((S[a].lon - S[b].lon) * 72_000, (S[a].lat - S[b].lat) * 111_000);
const awayFrom = (ks: number[], hold: number[]) => ks.filter((k) => hold.every((h) => metres(k, h) > BLACKOUT_M));
const modelTargets = variant.modelWeight > 0 ? awayFrom(idx('model', PEAK), idx('validation', PEAK)) : [];
const weightOf = (k: number) => (S[k].role === 'model' ? variant.modelWeight : 1);
console.log('city-model targets:', modelTargets.length, 'of', idx('model', PEAK).length, '(the rest lie within', BLACKOUT_M, 'm of a held-out station)');

// ---- 0. Level factors: minimise Σ GEH² over calibration stations (golden-section searches) ----
// GEH² weighs absolute errors on busy roads; a log error would let unloaded side streets inflate the level.
// Two factors: Vodafone's net change in presence misses most short internal trips (k_int ≫ 1), while commuters
// crossing the city boundary arrive and stay, so they are seen (k_ext ≈ 1). One shared k inflates entry roads.
const calib0 = idx('calibration', PEAK);
const isExt = (o: number, t: number) => !!(data.centroids[o].gateway || data.centroids[t].gateway);
const intPrior = priorCells({ ...data, prior: data.prior.filter(([o, t]) => !isExt(o, t)) });
const extPrior = priorCells({ ...data, prior: data.prior.filter(([o, t]) => isExt(o, t)) });
const rawPrior = [...intPrior, ...extPrior];
const nInt = intPrior.length;
const scaled = (ki: number, ke: number) => rawPrior.map(([o, t, v], i) => [o, t, v * (i < nInt ? ki : ke)] as [number, number, number]);
const levelErr = (ki: number, ke: number) => {
  const m = modelAll(solve(net, toDemand(scaled(ki, ke)), ASSIGN).flows);
  return [...calib0, ...modelTargets].reduce((e, s) => e + weightOf(s) * geh(m[s], S[s].hourly[PEAK]!) ** 2, 0);
};
const golden = (f: (x: number) => number, lo: number, hi: number) => {
  const phi = (Math.sqrt(5) - 1) / 2;
  let c1 = hi - phi * (hi - lo), c2 = lo + phi * (hi - lo), e1 = f(c1), e2 = f(c2);
  for (let i = 0; i < 10; i++) {
    if (e1 < e2) { hi = c2; c2 = c1; e2 = e1; c1 = hi - phi * (hi - lo); e1 = f(c1); }
    else { lo = c1; c1 = c2; e1 = e2; c2 = lo + phi * (hi - lo); e2 = f(c2); }
  }
  return e1 < e2 ? c1 : c2;
};
let kInt = 3, kExt = 1;
for (let round = 0; round < 2; round++) {  // coordinate descent
  kInt = golden((x) => levelErr(x, kExt), 0.5, 12);
  kExt = golden((x) => levelErr(kInt, x), 0.3, 6);
}
const levelInt = +kInt.toFixed(3), levelExt = +kExt.toFixed(3);
console.log('level factors: internal', levelInt, 'crossing the boundary', levelExt);

// ---- 1. Matrix estimation at 07–08: Spiess (1990) gradient method ----
// Parameters are factors per zone pair (centroid → centroid), applied to all its loading-node cells, so the
// estimation cannot invent detailed patterns below the zone level. Route-use shares come from the equilibrium
// solution (Tracker: Frank–Wolfe convex combination of all-or-nothing loadings), not from a single shortest path.
// Spiess: multiplicative update g ← g·(1 − λ·∂Z/∂g), Z = ½ Σ_s w_s (v_s − v̂_s)², w_s = 1 / max(v̂_s, 50),
// optimal step λ from the linearised flow change, λ ≤ 0.9 / max ∂Z/∂g (demand stays positive).
// Early stopping: the iteration count is chosen on an inner hold-out of whole junctions taken from the
// calibration stations; the outer validation stations are never used.
const groups = data.prior.map(([o, t, v]) => ({ o, t, v0: v * (isExt(o, t) ? levelExt : levelInt) }));
const cellsOf = groups.map((g) => loadingPairs(data.centroids[g.o], data.centroids[g.t]));
const demandOf = (f: Float64Array): OriginDemand[] => {
  const by = new Map<number, { d: number[]; v: number[]; g: number[] }>();
  groups.forEach((g, gi) => {
    for (const [a, b, share] of cellsOf[gi]) {
      const e = by.get(a) ?? { d: [], v: [], g: [] };
      e.d.push(b); e.v.push(g.v0 * f[gi] * share); e.g.push(gi);
      by.set(a, e);
    }
  });
  return [...by].map(([origin, e]) => ({ origin, dests: Int32Array.from(e.d), trips: Float64Array.from(e.v), groups: Int32Array.from(e.g) }));
};
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const calibAll = idx('calibration', PEAK);
const FOLDS = 5;
// Folds hold out whole junctions (all approaches of one controller) - the same unit as the outer holdout.
const junctionKey = (k: number) => (S[k].source === 'invipo' ? S[k].name.split(' · ')[0] : S[k].name);
const foldOf = (k: number) => hash(junctionKey(k)) % FOLDS;
const counted = new Set([...calibAll, ...modelTargets].flatMap((k) => S[k].edges));

function estimate(fitSet: number[], maxIter: number, monitor: number[]) {
  const f = new Float64Array(groups.length).fill(1);
  const trace: { iter: number; fit: number; monitor: number; held: number[] }[] = [];
  const score = (m: number[], ks: number[]) => ks.reduce((e, k) => e + weightOf(k) * geh(m[k], S[k].hourly[PEAK]!) ** 2, 0);
  for (let it = 0; it <= maxIter; it++) {
    const track: Tracker = { counted, usage: groups.map(() => new Map()) };
    const st = solve(net, demandOf(f), { ...ASSIGN, track });
    const model = modelAll(st.flows);
    trace.push({ iter: it, fit: score(model, fitSet), monitor: monitor.length ? score(model, monitor) : 0, held: monitor.map((k) => model[k]) });
    if (it === maxIter) break;
    const edgeStations = new Map<number, number[]>();
    for (const k of fitSet) for (const e of stationEdges(S[k], st.flows)) edgeStations.set(e, [...(edgeStations.get(e) ?? []), k]);
    const resid = new Map(fitSet.map((k) => [k, weightOf(k) * (model[k] - S[k].hourly[PEAK]!) / Math.max(S[k].hourly[PEAK]!, 50)]));
    // ∂Z/∂g_g = Σ_s w_s r_s p_gs with p_gs = usage_gs / T_g
    const grad = new Float64Array(groups.length);
    track.usage.forEach((u, g) => {
      const T = groups[g].v0 * f[g];
      if (!(T > 0)) return;
      let s = 0;
      for (const [e, v] of u) for (const k of edgeStations.get(e) ?? []) s += resid.get(k)! * v;
      grad[g] = s / T;
    });
    // Linearised station-flow change per unit λ: v'_s = −Σ_g usage_gs · ∂Z/∂g_g
    const vprime = new Map<number, number>(fitSet.map((k) => [k, 0]));
    track.usage.forEach((u, g) => {
      if (!grad[g]) return;
      for (const [e, v] of u) for (const k of edgeStations.get(e) ?? []) vprime.set(k, vprime.get(k)! - v * grad[g]);
    });
    let num = 0, den = 0;
    for (const k of fitSet) {
      const w = weightOf(k) / Math.max(S[k].hourly[PEAK]!, 50), r = model[k] - S[k].hourly[PEAK]!, vp = vprime.get(k)!;
      num += w * r * vp; den += w * vp * vp;
    }
    let lambda = den > 0 ? -num / den : 0;
    let gmax = 0;
    for (const x of grad) if (x > gmax) gmax = x;
    if (gmax > 0) lambda = Math.min(lambda, 0.9 / gmax);
    if (!(lambda > 0)) break;
    for (let g = 0; g < groups.length; g++) f[g] = Math.min(MAX_FACTOR, Math.max(1 / MAX_FACTOR, f[g] * (1 - lambda * grad[g])));
  }
  // stopped early (no descent step): the matrix stays as it is for the remaining iterations
  while (trace.length <= maxIter) trace.push({ ...trace[trace.length - 1], iter: trace.length });
  return { f, trace };
}

// Regularised factor model (Cascetta 1984 GLS with a log-normal prior; Tamin & Willumsen 1989 parameterisation):
// T_g = T̂_g · exp(α_o + β_d) with one departure and one arrival factor per zone (internal and external), so the
// prior's cell pattern is kept and each entry road is fitted by its own zone factors. Gauss–Newton on
// Z = Σ_s w_s (v_s − v̂_s)² + γ Σ θ², Jacobian ∂v_s/∂α_c = Σ_{g from c} usage_gs (equilibrium route shares).
const NC = data.centroids.length;
function solveSym(A: Float64Array, b: Float64Array, n: number): Float64Array {
  const L = new Float64Array(n * n);  // Cholesky A = L Lᵀ
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let sum = A[i * n + j];
    for (let k = 0; k < j; k++) sum -= L[i * n + k] * L[j * n + k];
    L[i * n + j] = i === j ? Math.sqrt(Math.max(sum, 1e-12)) : sum / L[j * n + j];
  }
  const y = new Float64Array(n), x = new Float64Array(n);
  for (let i = 0; i < n; i++) { let sum = b[i]; for (let k = 0; k < i; k++) sum -= L[i * n + k] * y[k]; y[i] = sum / L[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { let sum = y[i]; for (let k = i + 1; k < n; k++) sum -= L[k * n + i] * x[k]; x[i] = sum / L[i * n + i]; }
  return x;
}
function estimateFactors(fitSet: number[], maxIter: number, monitor: number[], gammaRel: number) {
  const P = 2 * NC, theta = new Float64Array(P);
  const f = new Float64Array(groups.length).fill(1);
  const trace: { iter: number; fit: number; monitor: number; held: number[] }[] = [];
  const score = (m: number[], ks: number[]) => ks.reduce((e, k) => e + weightOf(k) * geh(m[k], S[k].hourly[PEAK]!) ** 2, 0);
  let gamma = 0;
  for (let it = 0; it <= maxIter; it++) {
    groups.forEach((g, i) => { f[i] = Math.exp(theta[g.o] + theta[NC + g.t]); });
    const track: Tracker = { counted, usage: groups.map(() => new Map()) };
    const st = solve(net, demandOf(f), { ...ASSIGN, track });
    const model = modelAll(st.flows);
    trace.push({ iter: it, fit: score(model, fitSet), monitor: monitor.length ? score(model, monitor) : 0, held: monitor.map((k) => model[k]) });
    if (it === maxIter) break;
    // Jacobian rows per station (sparse over parameters)
    const edgeStations = new Map<number, number[]>();
    fitSet.forEach((k, r) => { for (const e of stationEdges(S[k], st.flows)) edgeStations.set(e, [...(edgeStations.get(e) ?? []), r]); });
    const J = fitSet.map(() => new Map<number, number>());
    track.usage.forEach((u, g) => {
      const { o, t } = groups[g];
      for (const [e, v] of u) for (const r of edgeStations.get(e) ?? []) {
        J[r].set(o, (J[r].get(o) ?? 0) + v);
        J[r].set(NC + t, (J[r].get(NC + t) ?? 0) + v);
      }
    });
    const H = new Float64Array(P * P), grad = new Float64Array(P);
    fitSet.forEach((k, r) => {
      const w = weightOf(k) / Math.max(S[k].hourly[PEAK]!, 50), res = model[k] - S[k].hourly[PEAK]!;
      const row = [...J[r]];
      for (const [a, va] of row) {
        grad[a] += w * va * res;
        for (const [b, vb] of row) H[a * P + b] += w * va * vb;
      }
    });
    if (it === 0) {  // γ relative to the median curvature of identified parameters
      const diag = [...Array(P).keys()].map((i) => H[i * P + i]).filter((x) => x > 0).sort((a, b) => a - b);
      gamma = gammaRel * (diag[diag.length >> 1] ?? 1);
    }
    for (let i = 0; i < P; i++) { H[i * P + i] += gamma; grad[i] += gamma * theta[i]; }
    const step = solveSym(H, grad.map((x) => -x), P);
    // Step control: route choice reacts to the new demand, so the linearisation can overshoot. Halve the step until
    // the penalised objective on the fitted stations improves (Levenberg–Marquardt-style backtracking).
    const objective = (th: Float64Array, m: number[]) => score(m, fitSet) + gamma * th.reduce((a, x) => a + x * x, 0);
    const current = objective(theta, model);
    let accepted = false;
    for (let scale = 1; scale >= 0.125 && !accepted; scale /= 2) {
      const trial = theta.map((x, i) => Math.max(-Math.log(MAX_FACTOR), Math.min(Math.log(MAX_FACTOR), x + scale * step[i])));
      groups.forEach((g, i) => { f[i] = Math.exp(trial[g.o] + trial[NC + g.t]); });
      const m = modelAll(solve(net, demandOf(f), ASSIGN).flows);
      if (objective(trial, m) < current) { theta.set(trial); accepted = true; }
    }
    if (!accepted) { while (trace.length <= maxIter) trace.push({ ...trace[trace.length - 1], iter: trace.length }); break; }
  }
  groups.forEach((g, i) => { f[i] = Math.exp(theta[g.o] + theta[NC + g.t]); });
  return { f, trace, theta };
}

// 5-fold cross-validation over whole junctions of the calibration set (outer validation never touched):
// sum the held-out Σ GEH² curves, then the parsimony rule – fewest iterations within 2 % of the minimum.
const FACTORS = variant.estimator === 'factors';
const MAX_ITER = FACTORS ? 6 : 20;
// γ grid for the factor model (relative to the median curvature); the Spiess estimator has no γ.
const GAMMAS = FACTORS ? [3, 1, 0.3, 0.1] : [0];
const run = (fitK: number[], iters: number, hold: number[], gamma: number) =>
  FACTORS ? estimateFactors(fitK, iters, hold, gamma) : estimate(fitK, iters, hold);
let best = { iter: 0, gamma: GAMMAS[0] }, cv: number[] = [], folds: { hold: number[]; trace: { held: number[] }[] }[] = [];
let bestScore = Infinity;
for (const gamma of GAMMAS) {  // strongest regularisation first: ties go to the simpler model
  const curve = new Array<number>(MAX_ITER + 1).fill(0), fs: typeof folds = [];
  for (let fold = 0; fold < FOLDS; fold++) {
    const hold = calibAll.filter((k) => foldOf(k) === fold);
    const fitK = [...calibAll.filter((k) => foldOf(k) !== fold), ...awayFrom(modelTargets, hold)];
    const { trace } = run(fitK, MAX_ITER, hold, gamma);
    trace.forEach((t) => { curve[t.iter] += t.monitor; });
    fs.push({ hold, trace });
  }
  const minCurve = Math.min(...curve), iter = curve.findIndex((x) => x <= 1.02 * minCurve);
  console.log('5-fold CV Σ GEH² by iteration' + (FACTORS ? ` (γ = ${gamma})` : '') + ':', curve.map(Math.round).join(' '), '→ stop at', iter);
  if (curve[iter] < bestScore / 1.02) { bestScore = curve[iter]; best = { iter, gamma }; cv = curve; folds = fs; }
}
// Each calibration station predicted by the fold that held its junction out, at the chosen iteration.
const cvModel = new Array<number>(S.length).fill(NaN);
for (const { hold, trace } of folds) {
  const t = trace[Math.min(best.iter, trace.length - 1)];
  hold.forEach((k, i) => { cvModel[k] = t.held[i]; });
}
const cvFit = fit(cvModel, calibAll, PEAK);
console.log('cross-validated 07–08 (each station predicted without its own junction):', JSON.stringify(cvFit));
const est = run([...calibAll, ...modelTargets], best.iter, [], best.gamma);
const factors = est.f;
data.od = groups.flatMap((g, gi) => cellsOf[gi].map(([a, b, share]) => [a, b, +(g.v0 * factors[gi] * share).toFixed(4)] as [number, number, number]));
const priorState = solve(net, toDemand(rawPrior), ASSIGN);
if (DRY) {
  const am = modelAll(solve(net, toDemand(data.od), { ...ASSIGN, maxIterations: 80, targetGap: 5e-4 }).flows);
  console.log('BENCH ' + JSON.stringify({ variant, level: { internal: levelInt, external: levelExt }, iterations: best.iter, gamma: best.gamma,
    cvGeh2: Math.round(cv[best.iter]), cv: cvFit, fit07: fit(am, calibAll, PEAK), validation07: fit(am, idx('validation', PEAK), PEAK),
    modelTargets: modelTargets.length }));
  if (process.argv.includes('--dump'))
    for (const k of [...calibAll, ...idx('validation', PEAK)])
      console.log('DUMP ' + JSON.stringify({ k, role: S[k].role, name: S[k].name, measured: S[k].hourly[PEAK], cv: Math.round(cvModel[k]), fit: Math.round(am[k]) }));
  process.exit(0);
}
const priorModel = modelAll(priorState.flows);
const calib = calibAll;
console.log('prior 07–08:', fit(priorModel, calib, PEAK), 'validation:', fit(priorModel, idx('validation', PEAK), PEAK));

// ---- TAG M3.1 significance of matrix changes (estimated vs level-scaled prior), zone-pair level ----
const regress = (x: number[], y: number[]) => {
  const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  const slope = sxy / sxx;
  return { slope: +slope.toFixed(3), intercept: +(my - slope * mx).toFixed(3), r2: +((sxy * sxy) / (sxx * syy)).toFixed(3) };
};
const before = groups.map((g) => g.v0), after = groups.map((g, i) => g.v0 * factors[i]);
const ends = (vals: number[]) => {
  const e = new Array<number>(data.centroids.length * 2).fill(0);
  groups.forEach((g, i) => { e[g.o] += vals[i]; e[data.centroids.length + g.t] += vals[i]; });
  return e;
};
// Free-flow centroid-to-centroid times for the trip-length distribution.
const ffDist = new Map<number, Float64Array>();
const adjacency = Array.from({ length: net.numNodes }, () => [] as number[]);
for (let i = 0; i < net.from.length; i++) adjacency[net.from[i]].push(i);
const freeFlow = (src: number) => {
  const dist = new Float64Array(net.numNodes).fill(Infinity), seen = new Uint8Array(net.numNodes);
  dist[src] = 0;
  const heap: [number, number][] = [[0, src]];
  while (heap.length) {
    heap.sort((a, b) => b[0] - a[0]);
    const [d, u] = heap.pop()!;
    if (seen[u]) continue;
    seen[u] = 1;
    for (const l of adjacency[u]) { const v = net.to[l], nd = d + net.t0[l]; if (nd < dist[v]) { dist[v] = nd; heap.push([nd, v]); } }
  }
  return dist;
};
for (const g of groups) if (!ffDist.has(g.o)) ffDist.set(g.o, freeFlow(data.centroids[g.o].nodes[0]));
const tld = (vals: number[]) => {
  let s = 0, s2 = 0, w = 0;
  groups.forEach((g, i) => {
    const t = ffDist.get(g.o)![data.centroids[g.t].nodes[0]] / 60;
    if (!Number.isFinite(t)) return;
    s += vals[i] * t; s2 += vals[i] * t * t; w += vals[i];
  });
  const mean = s / w;
  return { meanMin: +mean.toFixed(2), sdMin: +Math.sqrt(s2 / w - mean * mean).toFixed(2) };
};
const tag = {
  cells: regress(before, after), tripEnds: regress(ends(before), ends(after)),
  tripLength: { prior: tld(before), estimated: tld(after) },
  totalChange: +((after.reduce((a, b) => a + b, 0) / before.reduce((a, b) => a + b, 0)) - 1).toFixed(3),
  atBound: [...factors].filter((x) => x >= MAX_FACTOR - 1e-9 || x <= 1 / MAX_FACTOR + 1e-9).length, groups: groups.length,
  criteria: 'TAG M3.1 Table 5: cells slope 0.98–1.02, R² > 0.95; trip ends slope 0.99–1.01, R² > 0.98; trip-length mean and sd within 5 %',
};
console.log('TAG matrix-change check:', JSON.stringify(tag));
const amState = solve(net, toDemand(data.od), { ...ASSIGN, maxIterations: 80, targetGap: 5e-4 });
const amModel = modelAll(amState.flows);

// ---- 2. Hourly am/pm factors ----
const transposed = data.od.map(([o, t, v]) => [t, o, v] as [number, number, number]);
const pmModel = modelAll(solve(net, toDemand(transposed), ASSIGN).flows);
const hours: HourFactor[] = [];
const hourFit: Record<number, unknown> = {};
for (let h = 0; h < 24; h++) {
  const ks = idx('calibration', h);
  // Weighted least squares on a·AM + b·PM ≈ measured, weights 1/max(measured, 50), a, b ≥ 0.
  let saa = 0, sab = 0, sbb = 0, sam = 0, sbm = 0;
  for (const k of ks) {
    const m = S[k].hourly[h]!, w = 1 / Math.max(m, 50), A = amModel[k], B = pmModel[k];
    saa += w * A * A; sab += w * A * B; sbb += w * B * B; sam += w * A * m; sbm += w * B * m;
  }
  const det = saa * sbb - sab * sab;
  let am = det > 0 ? (sam * sbb - sbm * sab) / det : 0;
  let pm = det > 0 ? (sbm * saa - sam * sab) / det : 0;
  if (am < 0 || pm < 0) {
    const onlyA = saa > 0 ? Math.max(0, sam / saa) : 0, onlyB = sbb > 0 ? Math.max(0, sbm / sbb) : 0;
    const err = (a: number, b: number) => ks.reduce((e, k) => e + (a * amModel[k] + b * pmModel[k] - S[k].hourly[h]!) ** 2 / Math.max(S[k].hourly[h]!, 50), 0);
    [am, pm] = err(onlyA, 0) <= err(0, onlyB) ? [onlyA, 0] : [0, onlyB];
  }
  // Congestion is non-linear: re-assign once and rescale to the counts.
  const st = solve(net, toDemand([...data.od.map(([o, t, v]) => [o, t, v * am] as [number, number, number]),
    ...transposed.map(([o, t, v]) => [o, t, v * pm] as [number, number, number])]), ASSIGN);
  let model = modelAll(st.flows);
  let num = 0, den = 0;
  for (const k of ks) { const w = 1 / Math.max(S[k].hourly[h]!, 50); num += w * S[k].hourly[h]! * model[k]; den += w * model[k] ** 2; }
  const c = den > 0 ? num / den : 1;
  am *= c; pm *= c;
  model = model.map((x) => x * c);
  hours.push({ am: +am.toFixed(4), pm: +pm.toFixed(4) });
  hourFit[h] = { ...fit(model, ks, h), validation: fit(model, idx('validation', h), h) };
  console.log(String(h).padStart(2, '0') + ':00', 'am', am.toFixed(3), 'pm', pm.toFixed(3), JSON.stringify(hourFit[h]));
}

// The app uses demand(h) = am(h)·OD + pm(h)·ODᵀ for every hour, so report hour 07 as used.
const used07 = modelAll(solve(net, toDemand([...data.od.map(([o, t, v]) => [o, t, v * hours[PEAK].am] as [number, number, number]),
  ...transposed.map(([o, t, v]) => [o, t, v * hours[PEAK].pm] as [number, number, number])]), ASSIGN).flows);
const final = fit(used07, calib, PEAK), validation = fit(used07, idx('validation', PEAK), PEAK);
console.log('\nheld-out validation 07–08 (ŘSD 2025 census converted with TP 189 shares, Telraam):');
for (const k of idx('validation', PEAK))
  console.log('  ', S[k].name.slice(0, 60).padEnd(60), String(S[k].hourly[PEAK]).padStart(6), String(Math.round(used07[k])).padStart(6), geh(used07[k], S[k].hourly[PEAK]!).toFixed(1));
const all = [...factors];
data.meta.hours = hours;
data.meta.calibration = {
  method: 'variant chosen by cross-validation (scripts/benchmark.sh, docs/calibration-benchmark.json): gross trip ends (residents x survey rate, arrivals by day population) + Vodafone external / through flows; junction delays and turn bans, Akcelik delay on signal approaches; level factors k (internal / crossing the boundary); Spiess (1990) gradient matrix estimation per zone pair with equilibrium route shares, factors within [1/3, 3], iterations chosen by 5-fold cross-validation over whole junctions; hourly am/pm factors',
  level: { internal: levelInt, external: levelExt },
  calibrationStations: calib.length, validationStations: idx('validation', PEAK).length,
  prior07: fit(priorModel, calib, PEAK), final07: final, validation07: validation,
  priorValidation07: fit(priorModel, idx('validation', PEAK), PEAK),
  cellsAtBound: all.filter((x) => x >= MAX_FACTOR - 1e-9 || x <= 1 / MAX_FACTOR + 1e-9).length, cells: all.length,
  odme07: fit(amModel, calib, PEAK),
  estimationIterations: best.iter, ridgeGamma: FACTORS ? best.gamma : undefined, cvGeh2: cv.map(Math.round), crossValidated07: cvFit, matrixChange: tag,
  variant, cityModelTargets: modelTargets.length,
  priorTrips: Math.round(rawPrior.reduce((a, x) => a + x[2], 0)),
  trips07: Math.round(data.od.reduce((a, x) => a + x[2], 0) * (hours[PEAK].am + hours[PEAK].pm)),
  hours: hourFit,
};
console.log('\n', JSON.stringify({ ...data.meta.calibration, hours: undefined }, null, 1));
writeFileSync(path, JSON.stringify(data));
