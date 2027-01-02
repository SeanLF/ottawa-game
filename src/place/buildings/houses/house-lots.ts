import { fitted, PLANS, stretches } from "../../../base/design/shops.ts";
import type { Stack } from "../old-town/house-types.ts";
import { codeOf, tradeOf } from "../old-town/shop-trades.ts";
import type { Ring, Spot } from "./footprint-sides.ts";
import type { Row } from "./house-schema.ts";

const LOW_HOME = 0.15,
  HIGH_HOME = 0.35;
export interface Lot {
  own: number;
  kind: number;
  top: number;
  area: number;
  at: Spot;
  used?: boolean;
  row?: Row;
  stacks?: readonly Stack[];
}
export interface Site extends Lot {
  rings: Ring[];
  shut: boolean[][];
  street: (number | null)[];
  seed: number;
}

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
export interface Room {
  from: number;
  to: number;
  code: number;
  signed: boolean;
}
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
export const standing = (walls: Float32Array): ((x: number, y: number, but: number) => boolean) => {
  const at = whose(walls);
  return (x, y, but) => at(x, y, but) >= 0;
};

const DWELT = new Set([1, 6]),
  GLASS = 2;
export const FLATS = 13,
  LIVED_TOWERS = 0.45,
  LUCK = 7.31;
export const sells = ({ kind, used }: Pick<Lot, "kind" | "used">, here: boolean): boolean =>
  here || (!DWELT.has(kind) && (kind !== 0 || used === true));
export const TOWER = 18;
export const homely = ({ top, area }: Pick<Lot, "top" | "area">): boolean => top < 12.5 && area < 420;
export const offices = ({ kind, top, seed }: Pick<Site, "kind" | "top" | "seed">): boolean =>
  !DWELT.has(kind) && (kind === 5 || kind === GLASS || (top > FLATS && (seed * LUCK) % 1 > LIVED_TOWERS));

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
  WIDE = 2600;
export const placeOf = ({
  pictures: [
    {
      line: [ax, ay, bx, by],
    },
  ],
}: Row): Spot => [(ax + bx) / 2, (ay + by) / 2];
export const learns = ({ kind, top, area }: Lot): boolean =>
  KINDS.has(kind) && top > LOW && top < (kind === 6 ? TALL : HIGH) && area > SMALL && area < WIDE;
