/**
 * Data contract of the detour recommender (docs/detour-recommender.md §4). Shared by the UI and the detour service:
 * change it only in backward-compatible ways, and bump PROFILE_VERSION when vehicle presets or the method change
 * (cached results of the old version are then ignored).
 */

export type Category = 'car' | 'truck' | 'mhd';
/** Order of the cards in the D-15 view. */
export const CATEGORIES: readonly Category[] = ['car', 'truck', 'mhd'];
export const CATEGORY_LABELS: Record<Category, string> = {
  car: 'Osobní vozidla',
  truck: 'Nákladní vozidla nad 3,5 t',
  mhd: 'Autobusy MHD',
};

export const PROFILE_VERSION = 1;

/** [lon, lat] in WGS84. */
export type LonLat = [number, number];

/** A closed road piece as clicked in the app (its geometry from OpenStreetMap). */
export interface ClosureSegment {
  coords: LonLat[];
  name?: string;
  oneway?: boolean;
}

export interface DetourRequest {
  closure: { segments: ClosureSegment[] };
  /** Default: all three. */
  categories?: Category[];
  /** Also check whether trucks / buses may drive the closed road at all (optional, slower). */
  neediness?: boolean;
}

/**
 * ok: detour found. cut-off: no way around for this category, although it can drive the road when open.
 * not-allowed: this category cannot use the road even when open (or Valhalla could only start/end far away).
 * error: router or network failure (never cached).
 */
export type DetourStatus = 'ok' | 'cut-off' | 'not-allowed' | 'error';

/** A point where a detour starts or ends, with the heading of travel (degrees, 0 = north). */
export interface Waypoint { lon: number; lat: number; heading: number }

export interface Route {
  km: number;
  min: number;
  /** Streets the route uses, in order, without the closed road. */
  via: string[];
  coords: LonLat[];
}

export interface CategoryResult {
  status: DetourStatus;
  /** The recommended detour (status ok). */
  detour?: Route;
  /** Same start and end with the road open – the reference for deltaKm / deltaMin. */
  baseline?: { km: number; min: number };
  deltaKm?: number;
  deltaMin?: number;
  /** Router message for status error. */
  message?: string;
}

/** One direction of travel through the closed stretch. A two-way road gives two legs; the UI picks which to show. */
export interface DetourLeg {
  /** Name of the closed road ('' when unnamed). */
  road: string;
  /** Compass direction of travel in Czech: sever, severovýchod, východ, jihovýchod, jih, jihozápad, západ, severozápad. */
  direction: string;
  /** Length of the closed route between the two ends (m). */
  closedLen: number;
  from: Waypoint;
  to: Waypoint;
  results: Partial<Record<Category, CategoryResult>>;
}

export interface DetourResponse {
  /** Closure key: see closureKey() in client.ts. Also the cache file name. */
  key: string;
  cached: boolean;
  computedAt: string;
  profileVersion: number;
  legs: DetourLeg[];
  /** Only with neediness: may trucks / buses drive the closed road? */
  allowed?: Partial<Record<'truck' | 'mhd', boolean | 'unknown'>>;
  /** Must be shown wherever the routes are displayed. */
  attribution: string;
}
