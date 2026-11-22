/** One directed edge in one hour. ratio = travel time / free-flow travel time (null without speed). */
export interface EdgeReading {
  flow: number;
  speed: number | null;
  ratio: number | null;
  change: number;
}

/** Hourly model output in the pipeline's columnar layout (base.json, scenario results). */
export interface HourlyTraffic {
  edges: string[];
  flow: number[][];
  speed: (number | null)[][];
  freeSpeed: number[];
}

/**
 * Readings of one hour, keyed by edge id. 'delta' (same edge order as traffic, flow differences in voz/h)
 * fills 'change'. The result is a new Map each call: pass it to the traffic module as is.
 */
export function hourReadings(
  traffic: HourlyTraffic,
  hour: number,
  delta?: { flow: number[][] } | null,
) {
  const out = new Map<string, EdgeReading>();
  traffic.edges.forEach((id, i) => {
    const speed = traffic.speed[i]?.[hour] ?? null;
    out.set(id, {
      flow: traffic.flow[i]?.[hour] ?? 0,
      speed,
      ratio: speed == null ? null : traffic.freeSpeed[i] / Math.max(0.1, speed),
      change: delta?.flow[i]?.[hour] ?? 0,
    });
  });
  return out;
}
