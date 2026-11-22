import type { Map as MlMap } from "maplibre-gl";
import { TOKENS } from "./tokens";

/** Draws an image once per map (images survive module remounts). */
function ensure(
  map: MlMap,
  id: string,
  size: number,
  draw: (g: CanvasRenderingContext2D, s: number) => void,
  options: {
    sdf?: boolean;
    pixelRatio?: number;
    content?: [number, number, number, number];
    stretchX?: [number, number][];
    stretchY?: [number, number][];
  } = {},
) {
  if (map.hasImage(id)) return;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  draw(g, size);
  map.addImage(id, g.getImageData(0, 0, size, size), { pixelRatio: 2, ...options });
}

/** Diagonal hatch for planned closures (line-pattern). */
export const hatch = (map: MlMap) =>
  ensure(map, "hatch", 16, (g, s) => {
    g.fillStyle = TOKENS.white;
    g.fillRect(0, 0, s, s);
    g.strokeStyle = TOKENS.closurePlanned;
    g.lineWidth = 3;
    for (const o of [-s, 0, s]) {
      g.beginPath();
      g.moveTo(o, s);
      g.lineTo(o + s, 0);
      g.stroke();
    }
  });

/** Filled circle (SDF: tinted with icon-color, outline via icon-halo). */
export const circle = (map: MlMap) =>
  ensure(
    map,
    "circle",
    48,
    (g, s) => {
      g.fillStyle = "#000";
      g.beginPath();
      g.arc(s / 2, s / 2, s / 2 - 6, 0, 2 * Math.PI);
      g.fill();
    },
    { sdf: true },
  );

/** Chevron pointing right (along the line), SDF. */
export const arrow = (map: MlMap) =>
  ensure(
    map,
    "arrow",
    32,
    (g, s) => {
      g.strokeStyle = "#000";
      g.lineWidth = 5;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.beginPath();
      g.moveTo(s * 0.35, s * 0.25);
      g.lineTo(s * 0.65, s * 0.5);
      g.lineTo(s * 0.35, s * 0.75);
      g.stroke();
    },
    { sdf: true },
  );

/** Rounded chip behind date labels, stretched to the text (icon-text-fit). */
export const chip = (map: MlMap) =>
  ensure(
    map,
    "chip",
    32,
    (g, s) => {
      g.fillStyle = TOKENS.white;
      g.strokeStyle = TOKENS.closurePlanned;
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(2, 2, s - 4, s - 4, 8);
      g.fill();
      g.stroke();
    },
    { stretchX: [[10, 22]], stretchY: [[10, 22]], content: [8, 8, 24, 24] },
  );
