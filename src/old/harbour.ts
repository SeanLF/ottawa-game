import type { Outline } from "../core/around";
import type { Raised } from "../bridge/raised";
import { BOARD, OAK } from "../water/kinds.ts";
import { beam, type Heap } from "../water/sweep.ts";
import { LEVEL, QUAY, sides, wharfAt } from "./dock.ts";
import table from "./harbour.json" with { type: "json" };
import type { Plot } from "./stock";

type Spot = [x: number, y: number];
/** Something that stands somewhere: `face` counts from east against the clock. */
export interface Stands {
  x: number;
  y: number;
  z: number;
  face: number;
}
const { boats, sheds: houses, lumber, coal, cord, barrels, cranes, carts, men } = table,
  EARTH = 0.06,
  RIGHT = Math.PI / 2;
const at = (side: number, s: number, out: number): Spot => sides[side].at(s, -out) as Spot,
  along = (side: number): number => Math.atan2(sides[side].way[1], sides[side].way[0]);
/** The ground there: planks, or the yard behind them. */
const floorAt = (x: number, y: number): number => {
  const on = wharfAt(x, y);
  return on && on.out <= on.wharf.wide ? QUAY : QUAY - EARTH;
};
const stands = ([side, s, out]: readonly number[], turn = 0): Stands => {
  const [x, y] = at(side, s, out);
  return { x, y, z: floorAt(x, y), face: along(side) + turn };
};
/** A rectangle round a place: metres before, behind, to its left and to its right. */
const round = ({ x, y, face }: Stands, fore: number, aft: number, left: number, right = left): Outline => {
  const c = Math.cos(face),
    s = Math.sin(face);
  return (
    [
      [fore, left],
      [-aft, left],
      [-aft, -right],
      [fore, -right],
    ] as const
  ).map(([u, v]): Spot => [x + c * u - s * v, y + s * u + c * v]);
};

/** The deck of each kind of boat over its keel, how deep it floats, and where on its length the plank to the wharf lies. */
export const HULLS = {
  barge: { deck: 2.25, draught: 1.4, rim: 2.53, plank: -6.8, long: 26, wide: 5.8, fore: 10.6, aft: 11.8 },
  steamer: { deck: 2.15, draught: 1.35, rim: 2.44, plank: 8.6, long: 28, wide: 5.6, fore: 11, aft: 12 },
} as const;
const HOLD = [-3.6, 0.5, 4.6, 8.7],
  CABIN = [-11.6, -8],
  HOUSE = [-10, 7],
  RAMP = 0.6;
type Load = "lumber" | "coal" | "cord";
export interface Boat extends Stands {
  kind: keyof typeof HULLS;
  load?: Load;
}
/** The boats that lie at the wharves. `z` is the keel. */
export const moored: readonly Boat[] = boats.map(({ kind, side, at: s, out, load }) => {
  const one = kind as Boat["kind"];
  return { ...stands([side, s, out]), z: LEVEL - HULLS[one].draught, kind: one, load: load as Load | undefined };
});
const spot = ({ x, y, face }: Stands, u: number, v: number): Spot => [
  x + Math.cos(face) * u - Math.sin(face) * v,
  y + Math.sin(face) * u + Math.cos(face) * v,
];
const lain = (load: Load): (Stands & { boat: Boat })[] =>
  moored
    .filter((b) => b.load === load)
    .flatMap((b) =>
      HOLD.map((u) => {
        const [x, y] = spot(b, u, 0);
        return { x, y, z: b.z + HULLS[b.kind].deck, face: b.face, boat: b };
      }),
    );

/** The sheds of the wharves as plots for a house, with their gates to the water. */
export const sheds: readonly Plot[] = houses.map(({ side, from, to, out, deep }, k) => ({
  a: at(side, to, out),
  b: at(side, from, out),
  deep,
  use: "back",
  seed: 11 + k * 7.3,
  like: 0.1 + 0.05 * k,
}));
const dice = (a: number, b: number): number => Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1;
const stacked = lumber.flatMap(({ side, from, to, each, outs, gap }) =>
  outs.flatMap((out, row) =>
    Array.from({ length: Math.floor((to - from) / each) + 1 }, (_, k) => ({
      side,
      s: from + k * each,
      out,
      row,
      k,
    })).filter(({ k }) => (k + row * 2) % gap !== gap - 1),
  ),
);
/** Piles of boards in the yard and on the barges, as src/old/lumber.ts wants them: x, y, z, how high, how old, which way the lid slopes. One list for each way they lie. */
export const boards: readonly { name: string; turn: number; piles: number[] }[] = [
  ...lumber.map(({ side }) => ({
    name: "canal basin",
    turn: (along(side) * 180) / Math.PI,
    piles: stacked
      .filter((p) => p.side === side)
      .flatMap(({ s, out, row, k }) => {
        const { x, y, z } = stands([side, s, out]);
        return [x, y, z, 2.4 + 2.8 * dice(k, row), dice(k + 9, row), row];
      }),
  })),
  ...moored
    .filter((b) => b.load === "lumber")
    .map((b, n) => ({
      name: "barge",
      turn: (b.face * 180) / Math.PI,
      piles: lain("lumber")
        .filter((p) => p.boat === b)
        .flatMap(({ x, y, z }, k) => [x, y, z, 1.5 + 0.7 * dice(k, n + 3), 0.1 + 0.3 * dice(k, n), k % 2]),
    })),
];
/** Coal: a place, and how long, wide and high the heap is. */
export const heapsOfCoal: readonly (Stands & { size: readonly [number, number, number] })[] = [
  ...coal.map(([side, s, out, long, wide, high]) => ({ ...stands([side, s, out]), size: [long, wide, high] as const })),
  ...lain("coal").map((p, k) => ({ ...p, size: [4.6, 4.7, 1.1 + 0.4 * dice(k, 5)] as const })),
];
/** Cordwood, a stack four metres long each. */
export const stacksOfWood: readonly Stands[] = [
  ...cord.map((p) => stands(p)),
  ...lain("cord").flatMap((p) =>
    [-1.25, 1.25].map((v) => {
      const [x, y] = spot(p, 0, v);
      return { ...p, x, y };
    }),
  ),
];
export const barrelsAt: readonly Stands[] = barrels.map((p) => stands(p));
/** A crane looks at the water. */
export const cranesAt: readonly Stands[] = cranes.map((p) => stands(p, RIGHT));
export const cartsAt: readonly (Stands & { model: string })[] = carts.map(([model, side, s, out, turn]) => ({
  ...stands([side as number, s as number, out as number], ((turn as number) * Math.PI) / 180),
  model: model as string,
}));
export const HOURS = men.hours;
/** The men who work there: two who talk, one who stands, one who goes to and fro over `long` metres. */
export const hands: readonly (Stands & { act: "talk" | "hear" | "stand" | "walk"; long: number })[] = [
  ...men.talk.flatMap(([side, s, out], k) => {
    const turn = 0.5 * (dice(k, 2) - 0.5),
      way = [Math.cos(turn), Math.sin(turn)];
    return [-1, 1].map((e) => ({
      ...stands([side, s + e * 0.55 * way[0], out - e * 0.55 * way[1]], turn + (e < 0 ? 0 : Math.PI)),
      act: e < 0 ? ("talk" as const) : ("hear" as const),
      long: 0,
    }));
  }),
  ...men.stand.map(([side, s, out, turn]) => ({
    ...stands([side, s, out], (-turn * Math.PI) / 180),
    act: "stand" as const,
    long: 0,
  })),
  ...men.walk.map(([side, from, to, out]) => ({ ...stands([side, from, out]), act: "walk" as const, long: to - from })),
];
/** What he cannot walk through. Sheds stop him as houses do. */
export const solids: readonly Outline[] = [
  ...stacked.map(({ side, s, out }) => round(stands([side, s, out]), 1.85, 1.85, 2.45)),
  ...heapsOfCoal.map((h) => round(h, h.size[0] * 0.42, h.size[0] * 0.42, h.size[1] * 0.42)),
  ...stacksOfWood.map((w) => round(w, 2, 2, 0.62)),
  ...barrelsAt.map((b) => round(b, 1, 1, 0.6)),
  ...cranesAt.map((c) => round(c, 0.4, 0.4, 0.4)),
  ...cartsAt.map((c) => round(c, c.model === "dray" ? 6 : 4.5, 1.1, 0.8)),
  ...moored.map((b) => (b.kind === "barge" ? round(b, CABIN[1], -CABIN[0], 1.75) : round(b, HOUSE[1], -HOUSE[0], 2))),
  ...lain("lumber").map((p) => round(p, 1.85, 1.85, 2.45)),
];
const flat = (ring: Outline, z: number): Raised => ({
  rings: [[...ring, ring[0]].map(([x, y]) => [x, y, z, z])],
  grid: { x: 0, y: 0, n: 2, z: [z, z, z, z] },
});
const plankOf = (b: Boat): { from: Spot; to: Spot; z: number } => {
  const { plank, wide, rim } = HULLS[b.kind];
  return { from: spot(b, plank, -wide / 2 - 1.5), to: spot(b, plank, -wide / 2 + 0.5), z: b.z + rim };
};
/** The decks, and the planks that lead to them. */
export const decks: readonly Raised[] = moored.flatMap((b) => {
  const { deck, wide, fore, aft } = HULLS[b.kind],
    { from, to, z } = plankOf(b);
  return [
    flat(round(b, fore, aft, wide / 2 - 0.25), b.z + deck),
    flat(round({ x: (from[0] + to[0]) / 2, y: (from[1] + to[1]) / 2, z, face: b.face }, RAMP, RAMP, 1), z),
  ];
});
/** Planks to the boats and the ropes that hold them. */
export const rigging = (h: Heap): void => {
  for (const b of moored) {
    const { from, to, z } = plankOf(b),
      { long, wide, rim } = HULLS[b.kind];
    beam(h, [...from, z - 0.07], [...to, z - 0.07], RAMP * 2, 0.07, BOARD, LEVEL);
    for (const e of [-1, 1]) {
      const a = spot(b, e * long * 0.38, -wide / 2 + 0.35),
        c = spot(b, e * long * 0.53, -wide / 2 - 1.5),
        mid: Spot = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2],
        top = b.z + rim + 0.12;
      beam(h, [...a, top], [...mid, QUAY + 0.12], 0.045, 0.045, OAK, LEVEL);
      beam(h, [...mid, QUAY + 0.12], [...c, QUAY + 0.32], 0.045, 0.045, OAK, LEVEL);
    }
  }
};
