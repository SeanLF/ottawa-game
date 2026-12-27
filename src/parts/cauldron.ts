// @ts-nocheck
/** The maple leaf cauldron of 2017 on Marion Dewar Plaza: a square concrete pillar and two rings of folded metal leaves round the fire, 6.2 m high. */
import { ShapeUtils, Vector2 } from "three";
import { letters } from "./extras.ts";
import { cross, unit } from "./sheet.ts";
import { word } from "./word.ts";

const HALF = [
    [0, 0],
    [0.035, 0.2],
    [0.3, 0.15],
    [0.26, 0.27],
    [0.5, 0.43],
    [0.42, 0.48],
    [0.47, 0.64],
    [0.29, 0.59],
    [0.26, 0.66],
    [0.13, 0.52],
    [0.2, 0.82],
    [0.11, 0.78],
    [0, 1],
  ],
  TRIANGLES = ShapeUtils.triangulateShape(
    HALF.map(([u, v]) => new Vector2(u, v)),
    [],
  ),
  METAL = [0.46, 0.475, 0.49],
  STONE = [0.36, 0.35, 0.325];
/** One leaf: it stands on foot, leans out by lean, and both halves are folded back from its rib. */
const leaf = (s, foot, turn, lean, size, fold) => {
  const out = [Math.cos(turn), Math.sin(turn), 0],
    side = [-Math.sin(turn), Math.cos(turn), 0],
    up = [out[0] * Math.sin(lean), out[1] * Math.sin(lean), Math.cos(lean)],
    face = cross(side, up);
  for (const e of [-1, 1]) {
    const p = HALF.map(([u, v]) =>
        foot.map((c, q) => c + size * (side[q] * u * e * Math.cos(fold) + up[q] * v - face[q] * u * Math.sin(fold))),
      ),
      n = unit(
        cross(
          p[4].map((v, q) => v - p[0][q]),
          p.at(-1).map((v, q) => v - p[0][q]),
        ),
      ).map((v) => v * e);
    for (const t of TRIANGLES) {
      const q = t.map((k) => p[k]),
        m = cross(
          q[1].map((v, k) => v - q[0][k]),
          q[2].map((v, k) => v - q[1][k]),
        );
      s.put(
        "solid",
        m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > 0 ? q : q.reverse(),
        n,
        q.map(() => [0, 0, 1e6, 0]),
        "steel",
        METAL,
      );
    }
  }
};
export const cauldron = (s, x, y, fine) => {
  const turn = 0.546,
    axis = [Math.cos(turn), Math.sin(turn), 0];
  s.bar([x, y, -0.8], [x, y, 0.22], 2.3, "plaster", axis, 2.3, STONE);
  s.bar([x, y, 0.2], [x, y, 3.35], 1.75, "plaster", axis, 1.75, STONE);
  s.bar([x, y, 3.3], [x, y, 3.55], 1.45, "bronze", axis, 1.45, [0.05, 0.045, 0.04]);
  for (let k = 0; k < 7; k += 1) {
    const a = turn + (k / 7) * Math.PI * 2;
    leaf(s, [x + Math.cos(a) * 0.62, y + Math.sin(a) * 0.62, 3.32], a, 0.62 + 0.1 * (k % 2), 2.55, 0.5);
  }
  for (let k = 0; k < (fine ? 6 : 0); k += 1) {
    const a = turn + ((k + 0.4) / 6) * Math.PI * 2;
    leaf(s, [x + Math.cos(a) * 0.5, y + Math.sin(a) * 0.5, 3.4], a, 0.2 + 0.08 * (k % 2), 2.75, 0.55);
  }
  if (fine)
    for (const way of [0, 180]) {
      const t = turn + (way / 180) * Math.PI,
        at = (u) => [x + Math.cos(t) * 0.875 - Math.sin(t) * u, y + Math.sin(t) * 0.875 + Math.cos(t) * u];
      for (const [text, high, from, u] of [
        ["2017", 0.42, 2.1, 0],
        ["OTTAWA", 0.24, 1.72, 0],
      ])
        letters(
          s,
          { at: at(u), face: (t / Math.PI) * 180, from, tone: [0.1, 0.1, 0.1], out: 0.03, look: "bronze" },
          word(text, high),
          true,
        );
    }
};
