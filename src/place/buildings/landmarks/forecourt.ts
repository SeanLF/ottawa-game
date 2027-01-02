import { body, level, upright } from "./building-shell.ts";
import type { sheet } from "./mesh-sheet.ts";

type Sheet = ReturnType<typeof sheet>;
const DOOR = [-673.06, 122.4],
  FACE = (-59.6 * Math.PI) / 180,
  OUT = [Math.cos(FACE), Math.sin(FACE)],
  ACROSS = [-OUT[1], OUT[0]],
  HALF = 16.4,
  DEEP = 6.5,
  WIDE = 9.2,
  RUN = 0.4,
  RISE = 0.15,
  GRANITE = [0.43, 0.41, 0.385],
  PALE = [0.52, 0.5, 0.47],
  BRONZE = [0.05, 0.075, 0.06];
export const TOP = 1.5;
const STEPS = Math.round(TOP / RISE);

export const treadAt = (u: number, d: number): number | null => {
  if (d < 0 || Math.abs(u) > HALF) return null;
  if (d <= DEEP) return TOP;
  if (Math.abs(u) > WIDE) return null;
  const k = Math.ceil((d - DEEP) / RUN);
  return Math.max(0, TOP - k * RISE);
};
const at = (u: number, d: number) => [0, 1].map((i) => DOOR[i] + ACROSS[i] * u + OUT[i] * d);
const box = (u0: number, u1: number, d0: number, d1: number) => [at(u0, d0), at(u1, d0), at(u1, d1), at(u0, d1)];
const robed = (s: Sheet, u: number, d: number, z: number, detail: boolean) => {
  const sides = detail ? 10 : 4,
    rows = [
      [0, 0.55, 0.45],
      [0.9, 0.42, 0.34],
      [1.7, 0.36, 0.28],
      [2.35, 0.46, 0.27],
      [2.55, 0.14, 0.14],
      [2.7, 0.23, 0.23],
      [2.95, 0.21, 0.21],
      [3.05, 0.02, 0.02],
    ];
  for (let r = 1; r < rows.length; r += 1)
    for (let k = 0; k < sides; k += 1) {
      const point = (row: number[], n: number) => [
          ...at(u + Math.cos((n / sides) * Math.PI * 2) * row[1], d + Math.sin((n / sides) * Math.PI * 2) * row[2]),
          z + row[0],
        ],
        p = [point(rows[r - 1], k), point(rows[r - 1], k + 1), point(rows[r], k + 1), point(rows[r], k)],
        turn = ((k + 0.5) / sides) * Math.PI * 2,
        n = [0, 1].map((i) => ACROSS[i] * Math.cos(turn) + OUT[i] * Math.sin(turn));
      s.put(
        "solid",
        p,
        [n[0], n[1], 0.15],
        p.map(() => [0, 0, 1e6, 0]),
        "bronze",
        BRONZE,
      );
    }
};
const statue = (s: Sheet, u: number, detail: boolean) => {
  const d = 8.4;
  body(s, box(u - 1.5, u + 1.5, DEEP, 10.2), -2, TOP + 0.25, "ashlar", GRANITE);
  body(s, box(u - 0.9, u + 0.9, d - 0.8, d + 0.8), TOP + 0.25, TOP + 1.85, "ashlar", PALE);
  robed(s, u, d, TOP + 1.85, detail);
  const side = Math.sign(u) * 0.55,
    from = [...at(u + side, d + 0.2), TOP + 1.85],
    to = [...at(u + side, d + 0.2), TOP + (u > 0 ? 3.7 : 3.2)];
  s.bar(from, to, 0.08, "bronze", [...OUT, 0], 0.08, BRONZE);
};
export const forecourt = (s: Sheet, _x: number, _y: number, detail: boolean) => {
  body(s, box(-HALF, HALF, 0, DEEP), -2, TOP, "ashlar", GRANITE, { top: ["ashlar", PALE] });
  for (let k = 1; k < STEPS; k += 1) {
    const [d0, d1] = [DEEP + (k - 1) * RUN, DEEP + k * RUN],
      z = TOP - k * RISE;
    level(s, box(-WIDE, WIDE, d0, d1), z, "ashlar", PALE);
    upright(s, [at(-WIDE, d0), at(WIDE, d0)], z, z + RISE, "ashlar", GRANITE, { back: true });
    for (const u of [-WIDE, WIDE]) upright(s, [at(u, d0), at(u, d1)], -2, z, "ashlar", GRANITE, { back: u < 0 });
  }
  upright(s, [at(-WIDE, DEEP + (STEPS - 1) * RUN), at(WIDE, DEEP + (STEPS - 1) * RUN)], -2, RISE, "ashlar", GRANITE, {
    back: true,
  });
  for (const u of [-WIDE - 1.5, WIDE + 1.5]) statue(s, u, detail);
};
