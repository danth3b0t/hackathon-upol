/** Map colours from the design tokens (design.pen "00 Tokens"). Brand reds never appear in map data. */
export const TOKENS = {
  traffic: ["#2E9A4B", "#B35F00", "#9C2F22", "#561010"],
  impactLessStrong: "#1D5A9E",
  impactLessMild: "#3F86C6",
  impactZero: "#BDBDBD",
  impactMoreMild: "#C2620A",
  impactMoreStrong: "#8A3B00",
  closureDraft: "#000000",
  closurePlanned: "#1A1A1A",
  detour: "#3C3C3B",
  land: "#F4F4F2",
  water: "#DCE6EE",
  road: "#FFFFFF",
  label: "#5E5E5E",
  building: "#E6E6E3",
  text: "#1A1A1A",
  white: "#FFFFFF",
} as const;

/** Travel time over free-flow travel time: class boundaries of plynulý · zhuštěný · pomalý · kolona. */
export const CONGESTION_STEPS = [1.15, 1.45, 1.9] as const;
export const CONGESTION_LABELS = ["plynulý", "zhuštěný", "pomalý", "kolona"] as const;
/** Volume classes per direction (voz/h): < 200 · 200–799 · 800–1599 · ≥ 1600. */
export const VOLUME_STEPS = [200, 800, 1600] as const;
/** Change classes (voz/h): beze změny below 30, strong from 350. */
export const CHANGE_STEPS = [30, 350] as const;

/** 0–3 congestion class of a travel-time ratio (same steps as the map). */
export function congestionClass(ratio: number) {
  return CONGESTION_STEPS.filter((s) => ratio >= s).length as 0 | 1 | 2 | 3;
}
