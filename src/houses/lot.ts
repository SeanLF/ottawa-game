import { fitted, PLANS, stretches } from "../design/shops.ts";
import type { Ring, Spot } from "./outline.ts";
import type { Stack } from "../old/stock.ts";
import { codeOf, tradeOf } from "../old/trades.ts";
import type { Row } from "./shape.ts";

/** Added to the kind of a wall where nothing is sold, for facade.glsl.js: with a low ground floor, or with one as high as the shops beside it. */
const LOW_HOME = 0.15,
  HIGH_HOME = 0.35;
/** What the city data says about a house: its kind as /kinds numbers it, its height, the ground it covers and its middle. */
export interface Lot {
  own: number;
  kind: number;
  top: number;
  area: number;
  at: Spot /** Is it known to be no home: a shop, an office, anything one can visit? */;
  used?: boolean /** How it looks, where that is known already: the houses of the 1890s come with their row and their chimneys. */;
  row?: Row;
  stacks?: readonly Stack[];
}
/** A lot with all that is needed to build it. For each side: whether a neighbour stands against it, and how many metres in front of it the street begins. */
export interface Site extends Lot {
  rings: Ring[];
  shut: boolean[][];
  street: (number | null)[];
  seed: number;
}

/** The houses of a block from its wall pieces, eight numbers a piece. */
export const lotsOf = (own: readonly number[], walls: Float32Array, kinds: Record<string, number>): Lot[] => {
  const sum = own.map(() => ({ x: 0, y: 0, n: 0, top: 0, area: 0 }));
  for (let k = 0; k < walls.length; k += 8) {
    const s = sum[walls[k + 7]],
      [ax, ay, bx, by] = [walls[k], walls[k + 1], walls[k + 2], walls[k + 3]];
    s.top = Math.max(s.top, walls[k + 5]);
    if (walls[k + 4] > 0) continue;
    s.x += ax;
    s.y += ay;
    s.n += 1;
    s.area += (ax * by - bx * ay) / 2;
  }
  return own.map((o, k) => ({
    own: o,
    kind: kinds[o] ?? 0,
    top: sum[k].top,
    area: Math.abs(sum[k].area),
    at: [sum[k].x / (sum[k].n || 1), sum[k].y / (sum[k].n || 1)],
  }));
};

export type Shop = Parameters<typeof stretches>[1][number];
/** A stretch of a wall with one shop, or one office, behind it. `code` is the room as rooms.glsl.js numbers it. */
export interface Room {
  from: number;
  to: number;
  code: number;
  signed: boolean;
}
/** The rooms behind each side of each house of a block. `aged`: as they were in the 1890s, by the boards of that time. */
export const roomsOf = (
  sites: readonly Pick<Site, "rings" | "seed">[],
  shops: readonly Shop[],
  aged = false,
): Room[][][] => {
  if (aged)
    return sites.map(({ rings: [ring], seed }) =>
      (ring?.sides ?? []).map(({ a, b }) =>
        stretches([...a, ...b], shops, seed, tradeOf).map(
          (r): Room => ({
            from: r.from,
            to: r.to,
            code: codeOf(r.room, Math.abs(seed * 13 + a[0] * 7.3 + a[1] * 3.1 + r.from)),
            signed: r.room > 0,
          }),
        ),
      ),
    );
  const walls = sites.flatMap(({ rings: [ring], seed }) =>
      (ring?.sides ?? []).map(({ a, b }) => ({ line: [...a, ...b], seed })),
    ),
    all = fitted(walls, shops),
    out = walls.map((_, k) =>
      all[k].map((r) => ({ from: r.from, to: r.to, code: r.room * PLANS + r.plan, signed: r.signed })),
    );
  let k = 0;
  return sites.map(({ rings: [ring] }) => (ring?.sides ?? []).map(() => out[k++]));
};

/** Which house of a block stands at a place, from its wall pieces, or -1: exact, where the map of closed ground is only as fine as two metres. */
export const whose = (walls: Float32Array): ((x: number, y: number, but: number) => number) => {
  const all = new Map<number, { low: Spot; high: Spot; rows: number[] }>();
  for (let k = 0; k < walls.length; k += 8) {
    if (walls[k + 4] > 0) continue;
    const [ax, ay, bx, by] = [walls[k], walls[k + 1], walls[k + 2], walls[k + 3]],
      h = all.get(walls[k + 7]) ?? { low: [ax, ay], high: [ax, ay], rows: [] };
    all.set(walls[k + 7], {
      low: [Math.min(h.low[0], ax, bx), Math.min(h.low[1], ay, by)],
      high: [Math.max(h.high[0], ax, bx), Math.max(h.high[1], ay, by)],
      rows: h.rows,
    });
    h.rows.push(k);
  }
  const list = [...all];
  return (x, y, but) =>
    list.find(
      ([own, { low, high, rows }]) =>
        own !== but &&
        x > low[0] &&
        x < high[0] &&
        y > low[1] &&
        y < high[1] &&
        rows.reduce((inside, k) => {
          const ay = walls[k + 1],
            by = walls[k + 3];
          return ay > y !== by > y && x < walls[k] + ((y - ay) / (by - ay)) * (walls[k + 2] - walls[k])
            ? !inside
            : inside;
        }, false),
    )?.[0] ?? -1;
};
/** Whether one of them stands there, but for one. */
export const standing = (walls: Float32Array): ((x: number, y: number, but: number) => boolean) => {
  const at = whose(walls);
  return (x, y, but) => at(x, y, but) >= 0;
};

const DWELT = new Set([1, 6]),
  FLATS = 13;
/** Is there shop glass at a stretch of the ground floor? In a house or below flats only where a shop is `here`, in a building of unknown sort only when something is known to be in it. */
export const sells = ({ kind, used }: Pick<Lot, "kind" | "used">, here: boolean): boolean =>
  here || (!DWELT.has(kind) && (kind !== 0 || used === true));
/** Above this a house stands free over its neighbours and looks the same from all sides. */
export const TOWER = 18;
/** Low and small, as a house for one family. */
export const homely = ({ top, area }: Pick<Lot, "top" | "area">): boolean => top < 12.5 && area < 420;
/** Are the upper floors offices? Not in houses and apartments, and a low house on a shopping street has flats over its shops. */
export const offices = ({ kind, top }: Pick<Lot, "kind" | "top">): boolean =>
  !DWELT.has(kind) && (kind === 5 || top > FLATS);

/** The kind a plain wall is drawn as, from the kind its height gives it. A small house of unknown sort is drawn as a home. `here`: a shop at this stretch, `some`: a shop anywhere in the house. */
export const wallKind = (kind: number, lot: Lot, here: boolean, some: boolean): number => {
  const known = { ...lot, used: lot.used || some };
  if (kind === 1 || kind > 4 || sells(known, here)) return kind;
  return lot.kind === 0 && homely(lot) ? 1 : kind + (some ? HIGH_HOME : LOW_HOME);
};

const KINDS = new Set([0, 1, 6]),
  LOW = 4.8,
  HIGH = 27,
  TALL = 45,
  SMALL = 38,
  WIDE = 2600,
  REACH = 350;
export const placeOf = ({
  pictures: [
    {
      line: [ax, ay, bx, by],
    },
  ],
}: Row): Spot => [(ax + bx) / 2, (ay + by) / 2];
/** May a house without a photo take its look from the photographed ones? Not a shed, a church or a tower of offices, and only where such houses are near. */
export const learns = (
  { kind, top, area, at: [x, y] }: Lot,
  taught: readonly Spot[],
  /** It is known to be an old house, so it learns from the old ones however far they are. */ old = false,
): boolean =>
  KINDS.has(kind) &&
  top > LOW &&
  top < (kind === 6 ? TALL : HIGH) &&
  area > SMALL &&
  area < WIDE &&
  (old || taught.some(([a, b]) => Math.hypot(a - x, b - y) < REACH));
