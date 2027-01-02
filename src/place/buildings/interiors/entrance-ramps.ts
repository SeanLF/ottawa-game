import type { Raised } from "../../ground/bridges/raised-surfaces.ts";
import { type Blueprint, cornersOf, edgesOf, placed } from "./blueprint.ts";
import { riseOf } from "./plan.ts";

type Site = Pick<Blueprint, "at" | "facing" | "street" | "approach" | "forecourt">;
type Court = NonNullable<Blueprint["forecourt"]>;
type Slope = Court["slopes"][number];
export const slopeAt = ({ box: [x0, y0, x1, y1], down, falls: [a, b] }: Slope, x: number, y: number): number => {
  const [t, u] =
    down === "front" ? [(y1 - y) / (y1 - y0), (x - x0) / (x1 - x0)] : [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)];
  return -t * (a + (b - a) * u);
};
export const pavedAt = ({ floor, slopes }: Court, x: number, y: number): number | null => {
  const on = ([x0, y0, x1, y1]: Slope["box"]): boolean => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  if (on(floor)) return 0;
  const s = slopes.find((one) => on(one.box));
  return s ? slopeAt(s, x, y) : null;
};
const CELL = 2,
  FIRST = 0.5,
  THIN = 0.01,
  ROOM = 0.22,
  TALL = 1.7;
export const floorsOf = (h: Site): Raised[] =>
  [
    ...(h.approach && !h.approach.within ? h.approach.floors : []).map((f) => ({
      box: f.box,
      rise: (x: number, y: number) => riseOf(f, x, y),
    })),
    ...(h.forecourt
      ? [
          { box: h.forecourt.floor, rise: () => 0 },
          ...h.forecourt.slopes.map((s) => ({ box: s.box, rise: (x: number, y: number) => slopeAt(s, x, y) })),
        ]
      : []),
  ].map((f) => {
    const { page, own } = placed(h),
      height = (x: number, y: number): number => h.street + f.rise(...own(x, y)),
      ring = cornersOf(f.box).map(page),
      xs = ring.map((p) => p[0]),
      ys = ring.map((p) => p[1]),
      x = Math.floor(Math.min(...xs)) - 1,
      y = Math.floor(Math.min(...ys)) - 1,
      n = Math.ceil((Math.max(...xs) - x) / CELL) + 1,
      rows = Math.ceil((Math.max(...ys) - y) / CELL) + 1;
    return {
      low: true,
      rings: [[...ring, ring[0]].map(([a, b]) => [a, b, height(a, b), height(a, b)])],
      grid: {
        x,
        y,
        n,
        z: Array.from({ length: n * rows }, (_, k) =>
          height(x + FIRST + CELL * (k % n), y + FIRST + CELL * Math.floor(k / n)),
        ),
      },
    };
  });
export const standsOf = (h: Pick<Blueprint, "at" | "facing" | "street" | "forecourt" | "fronts">): number[] => {
  if (!h.forecourt) return [];
  const { page } = placed(h);
  return [h.forecourt.stand.at, ...h.fronts.map((p) => p.at)].flatMap(([x, y]) =>
    edgesOf([x - ROOM, y - ROOM, x + ROOM, y + ROOM]).flatMap(([ax, ay, bx, by]) => [
      ...page([ax, ay]),
      ...page([bx, by]),
      THIN,
      TALL,
      h.street,
      -1,
    ]),
  );
};
export const cheeksOf = (h: Site): number[] => {
  const { page } = placed(h);
  return (h.approach && !h.approach.within ? h.approach.walls : []).flatMap(
    ({ line: [ax, ay, bx, by], from, high }) => [...page([ax, ay]), ...page([bx, by]), THIN, high, h.street + from, -1],
  );
};
