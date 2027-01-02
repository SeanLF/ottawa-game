import { readFileSync } from "node:fs";
import { lathe } from "./masonry-parts.ts";
import type { sheet } from "./mesh-sheet.ts";

type Sheet = Omit<ReturnType<typeof sheet>, "put" | "bar"> & {
  put: (
    kind: string,
    points: number[][],
    n: number[],
    walls: number[][],
    look: string,
    tone: number[],
    round?: number[][],
  ) => void;
  bar: (a: number[], b: number[], w: number, look: string, up?: number[], tall?: number, tone?: number[]) => void;
};
const shapes = JSON.parse(readFileSync(new URL("./thunderhead.json", import.meta.url), "utf8")),
  WHITE = [0.84, 0.84, 0.82],
  FLOOR = [0.5, 0.49, 0.46],
  R = 3.85;
export const thunderhead = (s: Sheet, x: number, y: number, fine: boolean) => {
  const { at, index, balls, of, white } = shapes[fine ? "near" : "far"],
    p = (k: number) => [at[k * 3], at[k * 3 + 1], at[k * 3 + 2]];
  for (let t = 0; t < index.length / 3; t += 1) {
    const q = [0, 1, 2].map((k) => p(index[t * 3 + k])),
      top = q.every((v) => v[2] > 10.99);
    if (t < white) {
      const turns = q.map((v) => Math.atan2(v[1], v[0])),
        wide = turns.map((a) => (Math.max(...turns) - Math.min(...turns) > Math.PI && a < 0 ? a + Math.PI * 2 : a) * R);
      s.put(
        "solid",
        q.map((v) => [v[0] + x, v[1] + y, v[2]]),
        top ? [0, 0, 1] : [q[0][0] / R, q[0][1] / R, 0],
        q.map((v, k) => (top ? [v[0], v[1], 1e6, 0] : [wide[k], v[2], 1e6, 11])),
        "concrete",
        WHITE,
        top ? undefined : q.map((v) => [v[0] / R, v[1] / R, 0]),
      );
    } else {
      const b = balls[of[t - white]],
        round = q.map((v) => v.map((c, k) => (b[k] - c) / b[3])),
        deep = q.reduce((sum, v) => sum + Math.hypot(v[0], v[1]), 0) / 3 / R,
        shade = 0.45 + 0.55 * deep * deep;
      s.put(
        "solid",
        q.map((v) => [v[0] + x, v[1] + y, v[2]]),
        round[0],
        q.map(() => [0, 0, 1e6, 0]),
        "mosaic",
        [shade, shade, shade],
        round,
      );
    }
  }
  const seam = (58 / 180) * Math.PI,
    out = [Math.cos(seam), Math.sin(seam), 0],
    foot = (z: number) => [x + out[0] * R, y + out[1] * R, z];
  if (fine) s.bar(foot(0), foot(11), 0.05, "bronze", out, 0.11, [0.03, 0.03, 0.03]);
  const sides = fine ? 48 : 16;
  for (const [r, z] of fine
    ? [
        [6.3, 0],
        [6.85, -0.15],
        [7.4, -0.3],
      ]
    : [[7, -0.1]]) {
    lathe(
      s,
      [x, y],
      [
        [r, -1.4],
        [r, z],
      ],
      sides,
      0,
      "concrete",
      FLOOR,
    );
    lathe(
      s,
      [x, y],
      [
        [r, z],
        [0, z + 0.002],
      ],
      sides,
      0,
      "concrete",
      FLOOR,
    );
  }
};
