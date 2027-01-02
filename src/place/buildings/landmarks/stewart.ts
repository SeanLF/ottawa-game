import { frameOf, pen, sidesOf } from "./classical-parts.ts";
import type { sheet } from "./mesh-sheet.ts";
import { pierced } from "./walls.ts";

type Sheet = ReturnType<typeof sheet>;
type Skin = [number, string, number[], number?];
type Side = ReturnType<typeof sidesOf>[number];

const OCHRE = [0.47, 0.315, 0.16],
  PLUM = [0.125, 0.047, 0.042],
  BASE = [0.15, 0.138, 0.125],
  FRIEZE = [0.095, 0.08, 0.068],
  DARK = [0.045, 0.056, 0.053],
  SASH = [0.56, 0.54, 0.48],
  TOP = 10.8;
const RING = [
  [0.5, -2.4],
  [0.5, 4.2],
  [0, 4.2],
  [0, 33.2],
  [-26.7, 33.6],
  [-26.7, 22],
  [-23.5, 22],
  [-23.5, 13],
  [-29.5, 13],
  [-29.5, 2],
  [-6, -1.5],
];
const MAIN: Skin[] = [
    [0.95, "masonry:3", BASE],
    [4.35, "plaster", PLUM],
    [4.95, "plaster", FRIEZE, 0.08],
    [TOP, "plaster", OCHRE],
  ],
  CORNER: Skin[] = [
    [0.95, "masonry:3", BASE],
    [TOP, "plaster", OCHRE],
  ];
const pane = (mid: number, wide: number, z0: number, z1: number, grid: number[]) => ({
  u0: mid - wide / 2,
  u1: mid + wide / 2,
  z0,
  z1,
  grid,
  tone: SASH,
});
const above = (mid: number) =>
  [
    [5.75, 7.4],
    [8.35, 9.9],
  ].map(([z0, z1]) => pane(mid, 2.1, z0, z1, [2, 1]));
const front = (long: number, back: boolean) =>
  Array.from({ length: 3 }, (_, k) => {
    const each = long / 3,
      mid = (k + 0.5) * each,
      last = back ? k === 0 : k === 2;
    return [
      ...[-1, 1].map((e) =>
        last ? pane(mid + e * 1.65, 1.9, 1.05, 3.95, [2, 1]) : pane(mid + e * 1.7, 3, 1, 4, [4, 4]),
      ),
      ...[-2.2, 2.2].flatMap((e) => above(mid + e)),
    ];
  }).flat();
const rows = (long: number, bays: number) =>
  Array.from({ length: bays }, (_, k) => above(((k + 0.5) * long) / bays)).flat();
export const stewart = (s: Sheet, _x: number, _y: number, detail: boolean) => {
  const d = pen(s, frameOf(-59.5, [725.5, 542.4])),
    sides = sidesOf(RING),
    wall = (k: number, skins: Skin[], holes: ReturnType<typeof pane>[] = []) =>
      pierced(d, sides[k], { to: TOP, skins, holes, deep: 0.2 }, detail),
    box = (u0: number, u1: number, v0: number, v1: number, z0: number, z1: number, tone: number[]) => {
      const r = [
        [u1, v0],
        [u1, v1],
        [u0, v1],
        [u0, v0],
      ];
      for (const w of sidesOf(r)) d.plate(w, 0, w.long, z0, z1, 0, "metal", tone);
      d.lid(r, z1, "flat");
    };
  wall(0, CORNER, [pane(3.2, 3.4, 1.3, 4.1, [2, 1]), ...above(3.2)]);
  wall(1, CORNER);
  wall(2, MAIN, front(sides[2].long, false));
  wall(3, CORNER, rows(sides[3].long, 6));
  wall(4, CORNER, rows(sides[4].long, 2));
  wall(5, CORNER);
  wall(6, CORNER, rows(sides[6].long, 2));
  wall(7, CORNER);
  wall(8, CORNER, rows(sides[8].long, 2));
  wall(9, MAIN, front(sides[9].long, true));
  wall(10, CORNER, [pane(3.2, 3.4, 1.3, 4.1, [2, 1]), ...above(3.2)]);
  const fronts: [Side, boolean][] = [
    [sides[2], false],
    [sides[9], true],
  ];
  if (detail)
    for (const [w, back] of fronts)
      for (const { u0, u1, z0, z1, grid } of front(w.long, back))
        if (grid[1] === 4) {
          d.block(w, u0 - 0.18, u0, z0, z1 + 0.18, 0, 0.07, "plaster", OCHRE);
          d.block(w, u1, u1 + 0.18, z0, z1 + 0.18, 0, 0.07, "plaster", OCHRE);
          d.block(w, u0, u1, z1, z1 + 0.18, 0, 0.07, "plaster", OCHRE, { sides: false, under: true });
        }
  d.belt(RING, -4, 0.95, 0.12, "masonry:3", BASE);
  d.belt(RING, 4.9, 5.12, 0.3, "metal", DARK, (k) => k === 2 || k === 9);
  d.belt(RING, TOP - 0.42, TOP, 0.24, "metal", DARK);
  d.lid(RING, TOP - 0.1, "flat");
  box(-19, -9, 9, 26, TOP - 0.1, 12.3, OCHRE);
  box(-12.5, -7, 6.5, 12, TOP - 0.1, 14.5, FRIEZE);
  box(-28, -23.5, 13, 22, -4, 4.8, OCHRE);
};
