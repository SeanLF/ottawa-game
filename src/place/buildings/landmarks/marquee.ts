import { word } from "./extruded-text.ts";
import type { sheet } from "./mesh-sheet.ts";
import { letters } from "./roof-details.ts";

type Sheet = ReturnType<typeof sheet>;
type Point = number[];

const GOLD = [0.62, 0.36, 0.03],
  NAVY = [0.012, 0.02, 0.09],
  RED = [0.36, 0.02, 0.025],
  INK = [0.02, 0.02, 0.022],
  CREAM = [0.62, 0.52, 0.36];
export const marquee = (
  s: Sheet,
  { at: [x, y], face, name, high, wide }: { at: Point; face: number; name: string; high: number; wide: number },
  detail: boolean,
) => {
  const t = (face * Math.PI) / 180,
    n = [Math.cos(t), Math.sin(t)],
    at = (u: number, d: number, z: number) => [x + n[0] * d - n[1] * u, y + n[1] * d + n[0] * u, z],
    none = [0, 0, 1e6, 0];
  const plate = ([u0, d0]: Point, [u1, d1]: Point, z0: number, z1: number, look: string, tone?: number[]) => {
    const p = [at(u0, d0, z0), at(u1, d1, z0), at(u1, d1, z1), at(u0, d0, z1)],
      ax = p[1][0] - p[0][0],
      ay = p[1][1] - p[0][1],
      long = Math.hypot(ax, ay);
    s.put(
      "solid",
      p,
      [ay / long, -ax / long, 0],
      look === "curtain:3"
        ? [
            [0, 0, long, z1 - z0],
            [long, 0, long, z1 - z0],
            [long, z1 - z0, long, z1 - z0],
            [0, z1 - z0, long, z1 - z0],
          ]
        : p.map(() => none),
      look,
      tone,
    );
  };
  const lid = (ring: Point[], z: number, up: number, tone?: number[]) =>
    s.put(
      "solid",
      (up > 0 ? ring : [...ring].reverse()).map(([u, d]) => at(u, d, z)),
      [0, 0, up],
      ring.map(() => none),
      "steel",
      tone,
    );
  const box = (ring: Point[], z0: number, z1: number, look: string, tone: number[] | undefined, rim: number[]) => {
    ring.slice(1).forEach((b, k) => {
      const a = ring[k];
      plate(a, b, z0, z0 + 0.16, "steel", rim);
      plate(a, b, z0 + 0.16, z1 - 0.16, look, tone);
      plate(a, b, z1 - 0.16, z1, "steel", rim);
    });
    lid(ring, z1, 1, rim);
    lid(ring, z0, -1, rim);
  };
  const canopy = [
      [-3.6, 0.02],
      [-2.7, 1.9],
      [2.7, 1.9],
      [3.6, 0.02],
    ],
    blade = [
      [-1.75, 0.05],
      [-1.75, 1.75],
      [-1.05, 1.75],
      [-1.05, 0.05],
    ],
    top = high + 1.2;
  plate([-wide / 2 + 0.3, 0.05], [wide / 2 - 0.3, 0.05], 0.7, 3.3, "plaster", CREAM);
  plate([-wide / 2 + 0.3, 0.06], [wide / 2 - 0.3, 0.06], -0.5, 0.7, "plaster", INK);
  plate([-2.2, 0.08], [2.2, 0.08], 0, 2.6, "curtain:2");
  for (const u of [-5.4, 4]) plate([u, 0.08], [u + 1.7, 0.08], 0.9, 2.7, "curtain:3");
  box(canopy, 3.3, 4.9, "curtain:3", undefined, GOLD);
  box(blade, 5.1, top, "steel", NAVY, RED);
  if (!detail) return;
  const step = (top - 5.6) / name.length;
  [...name.toUpperCase()].forEach((c, k) => {
    const from = top - 0.3 - (k + 1) * step + step * 0.14,
      sign = word(c, Math.min(0.9, step * 0.72));
    for (const [u, way] of [
      [-1.75, -90],
      [-1.05, 90],
    ])
      letters(s, { at: at(u, 0.9, 0).slice(0, 2), face: face + way, from, tone: GOLD, out: 0.05 }, sign, false);
  });
  const lines: [string, number][] = [
    ["TONIGHT", 4.2],
    ["CE SOIR", 3.62],
  ];
  for (const [text, z] of lines)
    letters(s, { at: at(0, 1.9, 0).slice(0, 2), face, from: z, tone: INK, out: 0.04 }, word(text, 0.36), false);
};
