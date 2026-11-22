import { CONGESTION_STEPS, type EdgeReading, type Network } from "@uzavirky/map";
import { lineLength } from "#lib/geo";

/**
 * Where the model's congestion class is not trustworthy (mvp-research/09-night-congestion.md): very short edges and
 * near-empty ones are dominated by signal waits, so they get the no-data style; below QUEUE_MIN_FLOW a high travel-time
 * ratio is a red light, not a queue, so the class stops at "zhuštěný".
 */
export const RELIABLE = { minLengthM: 20, minFlow: 5, queueMinFlow: 60 } as const;

/** Edge ids shorter than RELIABLE.minLengthM. */
export function shortEdges(network: Network) {
  return new Set(
    network.features
      .filter((r) => lineLength(r.geometry.coordinates) < RELIABLE.minLengthM)
      .map((r) => r.properties.id),
  );
}

/** Traffic (total) readings with the rules above applied; the change view keeps the raw readings. */
export function reliableReadings(readings: Map<string, EdgeReading>, short: Set<string>) {
  const cap = CONGESTION_STEPS[1] - 1e-6; // just below "pomalý"
  const out = new Map<string, EdgeReading>();
  for (const [id, r] of readings) {
    if (r.flow > 0 && (short.has(id) || r.flow < RELIABLE.minFlow))
      out.set(id, { ...r, speed: null, ratio: null });
    else if (r.flow < RELIABLE.queueMinFlow && r.ratio != null && r.ratio > cap)
      out.set(id, { ...r, ratio: cap });
    else out.set(id, r);
  }
  return out;
}
