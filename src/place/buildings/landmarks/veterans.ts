import { lathe } from "./masonry-parts.ts";
import type { sheet } from "./mesh-sheet.ts";
import { statue } from "./statues.ts";

type Sheet = ReturnType<typeof sheet>;
const BRONZE = [0.06, 0.048, 0.036],
  GRANITE = [0.36, 0.35, 0.33],
  Z = 68.0;
const FIGURES = [
  ["standing_man", 1.025, 0],
  ["standing_woman", 1.062, 90],
  ["lapel", 1.024, 180],
  ["book", 1.07, 270],
] as const;
export const veterans = (s: Sheet, x: number, y: number, detail: boolean) => {
  const cx = x,
    cy = y,
    top = Z + 1.0;
  lathe(
    s,
    [cx, cy],
    [
      [1.6, Z - 0.2],
      [1.6, Z + 0.1],
      [1.5, Z + 0.12],
      [1.5, top - 0.08],
      [1.6, top - 0.06],
      [1.6, top],
      [0.001, top],
    ],
    8,
    22.5,
    "granite",
    GRANITE,
    false,
  );
  for (const [name, scale, turn] of FIGURES) {
    const a = (turn * Math.PI) / 180,
      px = cx + Math.cos(a) * 0.56,
      py = cy + Math.sin(a) * 0.56;
    statue(s, name, [px, py, top], turn, scale, "bronze", BRONZE, detail);
  }
  const wing = (side: number, z: number, wide: number, span: number) =>
    s.bar(
      [cx + side * 0.18, cy, z],
      [cx + side * (0.18 + span), cy - 0.12, z + 0.18],
      wide,
      "bronze",
      [0, 0, 1],
      0.1,
      BRONZE,
    );
  s.bar([cx, cy, top + 0.72], [cx, cy, top + 2.6], 0.34, "bronze", [1, 0, 0], 0.3, BRONZE);
  s.bar([cx, cy - 0.05, top + 2.42], [cx, cy + 0.28, top + 2.58], 0.26, "bronze", [0, 1, 0], 0.2, BRONZE);
  wing(-1, top + 2.35, 0.46, 1.35);
  wing(1, top + 2.35, 0.46, 1.35);
  wing(-1, top + 2.12, 0.34, 1.12);
  wing(1, top + 2.12, 0.34, 1.12);
  s.bar([cx, cy, top + 1.86], [cx, cy - 0.3, top + 1.48], 0.46, "bronze", [0, 0, 1], 0.22, BRONZE);
};
