import { among } from "../cities/city.ts";
import { atOnce } from "./bites.ts";
import table from "./premises.json" with { type: "json" };
import type { Point, Segment } from "./plan.ts";

/** A name on a front of the city: from a to b with the street on its right, the ground at its foot, the top of its wall over that. */
export type Front = readonly [
  ax: number,
  ay: number,
  bx: number,
  by: number,
  base: number,
  top: number,
  name: string,
  sort: string,
];
/** All walls of a house on the ground, each with the outside on its right. */
export interface House {
  own: number;
  sides: readonly { a: readonly [number, number]; b: readonly [number, number] }[];
}
export interface Kind {
  id: string;
  for: string[];
  called?: string[];
  trade: string;
  use: "food" | "night" | "shop";
  hours: number;
  group: string;
  walls: (keyof typeof table.walls)[];
  floors: (keyof typeof table.floors)[];
  sides: string[];
  rows: string[];
  counter: string[];
  behind: string[];
  window: string[] /** What hangs over the tables along the walls, and over the shelves behind the counter. */;
  art?: string[];
  over?: string;
}
export const kinds = table.kinds as readonly Kind[];
/** The cities whose shops have rooms. The houses of the others have fronts and doors of their own, which these rooms do not know yet. */
export const cities = table.cities as readonly string[];
type Outline = Point[][];
/** The ground that the shops of the streets leave alone; null while that is not known, and in a city whose shops have no rooms. It asks for the outline of the Rideau Centre and never for the centre: that one is built only when he comes near it, and a shop across the city must not wait for it. */
export const claimed = (style: string, centre: Outline | null, halls: readonly Outline[]): readonly Outline[] | null =>
  centre && among(cities, style) ? [centre, ...halls] : null;
/** The room behind a shop front. Its own frame: x to the right as he comes in, y into the house from the wall. */
export interface Premise {
  id: string;
  name: string;
  sort: string;
  kind: Kind;
  own: number;
  at: Point /** The way in, in radians. */;
  facing: number;
  street: number;
  half: number;
  deep: number;
  high: number /** The top of its window over the street. */;
  head: number;
  seed: number;
}
export interface City {
  fronts: readonly Front[];
  houses: readonly House[] /** The height of the ground, or null where nothing is known. */;
  ground: (
    x: number,
    y: number,
  ) => number | null /** Whether a place is taken: another house stands there, or a hall that has its own doors. */;
  shut: (x: number, y: number, but: number) => boolean;
}

const {
    wide: [NARROW, WIDE],
    deep: [SHALLOW, DEEP],
    slim: SLIM,
    least: LEAST,
    high: [LOW, HIGH],
    step: STEP,
    side: SIDE,
    back: BACK,
    head: HEAD,
    before: BEFORE,
  } = table,
  ON = 0.75,
  EVEN = 0.98,
  SLACK = 0.02,
  OUT = 0.55,
  BITE = 0.25,
  PROBE = 0.15,
  SOLD = /food|shopping/;
const hash = (s: string): number => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
};
/** What a front sells, or null when he cannot go in there. A place that serves food is never a shop because of its name: the Mayflower is a pub. */
export const kindOf = (name: string, sort: string): Kind | null => {
  const last = sort.split("/").pop() ?? "",
    called = name.toLowerCase(),
    sells = SOLD.test(sort);
  return (
    kinds.find(
      (k) =>
        k.for.some((w) => last.includes(w)) ||
        (sells &&
          !(k.use === "shop" && sort.startsWith("food")) &&
          (k.called?.some((w) => called.includes(w)) ?? false)),
    ) ?? null
  );
};
/** The same shop is the same for ever: by its name and by where it stands, to a metre. */
export const idOf = ([ax, ay, bx, by, , , name]: Front): string =>
  `${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-")} ${Math.round((ax + bx) / 2)} ${Math.round((ay + by) / 2)}`;

interface Frame {
  at: Point;
  ux: number;
  uy: number;
}
const into = ({ at, ux, uy }: Frame, [x, y]: readonly [number, number]): Point => [
  (x - at[0]) * ux + (y - at[1]) * uy,
  -(x - at[0]) * uy + (y - at[1]) * ux,
];
/** From the frame of a room to the city. */
export const paged = ({ at, facing }: Pick<Premise, "at" | "facing">, x: number, y: number): Point => {
  const c = Math.cos(facing),
    s = Math.sin(facing);
  return [at[0] + s * x + c * y, at[1] - c * x + s * y];
};
/** The way before a door: open ground, though the map of the roofs, a metre coarse, has the house stand on it. */
export const before = (p: Pick<Premise, "at" | "facing">, x: number, y: number): boolean => {
  const c = Math.cos(p.facing),
    s = Math.sin(p.facing),
    dx = x - p.at[0],
    dy = y - p.at[1],
    out = -(c * dx + s * dy);
  return out > 0 && out < BEFORE && Math.abs(s * dx - c * dy) < table.door.way;
};
/** The ground a room covers, with some more round it. */
export const boxOf = (p: Pick<Premise, "at" | "facing" | "half" | "deep">, more = 0): Point[] => [
  paged(p, -p.half - more, 0),
  paged(p, p.half + more, 0),
  paged(p, p.half + more, p.deep + more),
  paged(p, -p.half - more, p.deep + more),
];
/** Whether two rectangles share ground: no line along a side of one of them lies between them. */
export const crosses = (a: readonly Point[], b: readonly Point[]): boolean =>
  [a, b].every((r) =>
    [0, 1].every((k) => {
      const nx = r[k + 1][0] - r[k][0],
        ny = r[k + 1][1] - r[k][1],
        l = Math.hypot(nx, ny) || 1,
        on = (q: readonly Point[]): Point => {
          const all = q.map(([x, y]) => (x * nx + y * ny) / l);
          return [Math.min(...all), Math.max(...all)];
        },
        [a0, a1] = on(a),
        [b0, b1] = on(b);
      return a1 > b0 + SLACK && b1 > a0 + SLACK;
    }),
  );
/** The side of a house that a front hangs on. */
const wallOf = ([ax, ay, bx, by]: Front, houses: readonly House[]): { house: House; line: Segment } | null => {
  const x = (ax + bx) / 2,
    y = (ay + by) / 2,
    l = Math.hypot(bx - ax, by - ay) || 1;
  let best: { house: House; line: Segment } | null = null,
    near = ON;
  for (const house of houses)
    for (const { a, b } of house.sides) {
      const m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        ux = (b[0] - a[0]) / m,
        uy = (b[1] - a[1]) / m,
        u = (x - a[0]) * ux + (y - a[1]) * uy,
        off = Math.abs((x - a[0]) * uy - (y - a[1]) * ux);
      if (((bx - ax) * ux + (by - ay) * uy) / l < EVEN || u < 0 || u > m || off >= near) continue;
      near = off;
      best = { house, line: [...a, ...b] };
    }
  return best;
};
/** How far a room so wide can go straight in before a wall of its house comes. */
const depth = (frame: Frame, half: number, { sides }: House): number => {
  let least = Infinity;
  for (const { a, b } of sides) {
    let [[px, py], [qx, qy]] = [into(frame, a), into(frame, b)];
    if (px > qx) [px, py, qx, qy] = [qx, qy, px, py];
    if (qx <= -half || px >= half) continue;
    const at = (x: number): number => py + ((qy - py) * (x - px)) / (qx - px || 1),
      ends = qx - px < SLACK ? [py, qy] : [at(Math.max(px, -half)), at(Math.min(qx, half))];
    if (Math.max(...ends) > SIDE * 2) least = Math.min(least, Math.max(0, ...[Math.min(...ends)]));
  }
  return least - BACK;
};
interface Asked {
  id: string;
  front: Front;
  kind: Kind;
  frame: Frame;
  facing: number;
  own: number;
  half: number;
  most: number;
}
/** All shops of some fronts that he can walk into. Each room lies in its house and in no other room: of two that would cross, the later one by name keeps clear of all that the other could have, so the answer for a shop needs only its neighbours. */
export const premises = (city: City): Premise[] => atOnce(premisesOf(city));
/** The same, but it pauses after every shop. */
export const premisesOf = function* ({ fronts, houses, ground, shut }: City): Generator<"more", Premise[]> {
  const asks = (front: Front): Asked[] => {
      const kind = kindOf(front[6], front[7]),
        wall = kind && wallOf(front, houses);
      if (!kind || !wall) return [];
      const {
          house,
          line: [ax, ay, bx, by],
        } = wall,
        m = Math.hypot(bx - ax, by - ay),
        ux = (bx - ax) / m,
        uy = (by - ay) / m,
        along = (x: number, y: number): number => (x - ax) * ux + (y - ay) * uy,
        mid = along((front[0] + front[2]) / 2, (front[1] + front[3]) / 2),
        own = Math.min(WIDE, Math.hypot(front[2] - front[0], front[3] - front[1])) / 2;
      let from = Math.max(0, mid - own),
        to = Math.min(m, mid + own);
      for (const f of fronts) {
        const x = (f[0] + f[2]) / 2,
          y = (f[1] + f[3]) / 2,
          u = along(x, y);
        if (
          f === front ||
          Math.abs((x - ax) * uy - (y - ay) * ux) > ON ||
          (f[2] - f[0]) * ux + (f[3] - f[1]) * uy < 0 ||
          Math.abs(u - mid) > WIDE * 2
        )
          continue;
        if (u > mid) to = Math.min(to, (u + mid) / 2);
        else from = Math.max(from, (u + mid) / 2);
      }
      const half = (to - from) / 2 - SIDE,
        c = (from + to) / 2,
        frame: Frame = { at: [ax + ux * c, ay + uy * c], ux, uy },
        most = Math.min(DEEP, Math.max(LEAST, half * 2 * SLIM), depth(frame, half + SIDE / 2, house));
      return half * 2 < NARROW || most < SHALLOW
        ? []
        : [{ id: idOf(front), front, kind, frame, facing: Math.atan2(ux, -uy), own: house.own, half, most }];
    },
    asked: Asked[] = [],
    out: Premise[] = [];
  for (const front of fronts) {
    asked.push(...asks(front));
    yield "more";
  }
  asked.sort((p, q) => (p.id < q.id ? -1 : 1));
  const box = ({ frame: { at }, facing, half }: Asked, deep: number): Point[] =>
    boxOf({ at, facing, half, deep }, SIDE);
  const roomOf = (a: Asked, k: number): Premise[] => {
    const {
        id,
        front: [, , , , base, top, name, sort],
        kind,
        frame: { at },
        facing,
        own,
        half,
      } = a,
      spot = (x: number, y: number): Point => paged({ at, facing }, x, y),
      street = ground(...spot(0, -OUT));
    let deep = a.most;
    for (const b of asked.slice(0, k))
      if (Math.hypot(b.frame.at[0] - at[0], b.frame.at[1] - at[1]) < (DEEP + WIDE) * 2)
        while (deep >= SHALLOW && crosses(box(a, deep), box(b, b.most))) deep -= BITE;
    if (deep < SHALLOW || street === null || Math.abs(street - base) > STEP || top < LOW + BACK) return [];
    for (let far = OUT; far <= BEFORE; far += PROBE) {
      const z = ground(...spot(0, -far));
      if (z === null || Math.abs(z - street) > STEP || shut(...spot(0, -far), own)) return [];
    }
    if (boxOf({ at, facing, half, deep }).some(([x, y]) => shut(x, y, own))) return [];
    return [
      {
        id,
        name,
        sort,
        kind,
        own,
        at,
        facing,
        street,
        half,
        deep,
        high: Math.min(HIGH, top - BACK),
        head: Math.min(HEAD, Math.min(4.2, Math.max(2.5, top - 0.5)) - 1.1),
        seed: hash(id),
      },
    ];
  };
  for (const [k, a] of asked.entries()) {
    out.push(...roomOf(a, k));
    yield "more";
  }
  return out;
};
