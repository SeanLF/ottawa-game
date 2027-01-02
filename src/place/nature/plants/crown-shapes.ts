import { type BufferGeometry, Vector3 } from "three";
import { z } from "zod";
import { hash } from "../../../base/core/hash-noise.ts";
import { cardsIn } from "./leaf-thinning.ts";

export interface Soup {
  at: number[];
  up: number[];
  uv: number[];
  ink: number[];
  index: number[];
}
const number = z.number(),
  pair = z.tuple([number, number]),
  crown = z.strictObject({
    hull: z.array(pair).min(2),
    wide: number,
    clear: number,
    foot: number,
    lie: z.strictObject({ out: number, up: number, loose: number, hang: number }),
    stray: number,
    joined: number.optional(),
    towards: z.enum(["middle", "axis"]),
    under: z.strictObject({ high: number, out: number }).optional(),
    tip: z.strictObject({ from: number, size: number }).optional(),
    cards: z.record(z.string(), pair),
  }),
  levels = z.array(number.nullable()).max(4);
export type Crown = z.infer<typeof crown>;
export const shapeRow = crown.extend({
  preset: z.string(),
  type: z.enum(["deciduous", "evergreen"]),
  seeds: z.array(number),
  branch: z.strictObject({
    levels: number,
    ...Object.fromEntries(
      ["children", "angle", "start", "length", "sections", "segments", "gnarliness", "twist"].map((k) => [k, levels]),
    ),
    radius: z.array(number).length(4),
    taper: z.array(number).length(4).optional(),
  }),
  force: number,
  leaves: z.strictObject({
    billboard: z.enum(["single", "double"]),
    count: number,
    size: number,
    sizeVariance: number,
    angle: number,
    start: number,
  }),
});
export interface Spray {
  at: Vector3;
  along: Vector3;
}
interface Ranked extends Spray {
  seed: number;
  open: number;
  out: number;
  rank: number;
}
const CARD = 4,
  CORNERS = [
    [-0.5, 0.5],
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
  ] as const;

export const hullAt = (hull: Crown["hull"], t: number): number => {
  const k = hull.findIndex(([x]) => x >= t);
  if (k === 0) return hull[0][1];
  if (k < 0) return hull[hull.length - 1][1];
  const [a, b] = [hull[k - 1], hull[k]];
  return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]);
};
export const spraysOf = (leaves: BufferGeometry): Spray[] => {
  const p = leaves.attributes.position,
    corner = (k: number) => new Vector3().fromBufferAttribute(p, k);
  return Array.from({ length: p.count / CARD }, (_, n) => {
    const k = n * CARD,
      foot = corner(k + 1).lerp(corner(k + 2), 0.5),
      tip = corner(k).lerp(corner(k + 3), 0.5);
    return { at: foot.clone().lerp(tip, 0.5), along: tip.sub(foot).normalize() };
  });
};
const SLABS = 24,
  REACH = 0.9,
  WIDEST = 3;
export interface Frame {
  low: number;
  high: number;
  most: (y: number) => number;
}
export const frameOf = (sprays: readonly Spray[], { hull, wide, clear }: Crown): Frame => {
  const high = sprays.reduce((most, s) => Math.max(most, s.at.y), 0),
    low = Math.max(
      high * clear,
      sprays.reduce((least, s) => Math.min(least, s.at.y), high),
    );
  return { low, high, most: (y) => hullAt(hull, Math.min(1, Math.max(0, (y - low) / (high - low)))) * wide * high };
};
export const fitting = (sprays: readonly Spray[], { low, high, most }: Frame) => {
  const slab = (y: number) => Math.min(1, Math.max(0, (y - low) / (high - low))) * SLABS,
    reach = Array.from({ length: SLABS + 1 }, (_, n) => {
      const r = sprays
        .filter(({ at }) => Math.abs(slab(at.y) - n) < 1.2)
        .map(({ at }) => Math.hypot(at.x, at.z))
        .sort((a, b) => a - b);
      return r.length ? r[Math.floor(r.length * REACH)] : 1;
    });
  return (p: Vector3, wood: boolean): Vector3 => {
    const t = slab(p.y),
      n = Math.min(SLABS - 1, Math.floor(t)),
      have = Math.max(reach[n] + (reach[n + 1] - reach[n]) * (t - n), high * 0.007),
      grown = Math.min(WIDEST, most(p.y) / have),
      k = wood ? 1 + (grown - 1) * Math.min(1, Math.hypot(p.x, p.z) / (have * 0.35)) : grown;
    return p.set(p.x * k, p.y, p.z * k);
  };
};
export const inside = (
  { at }: Spray,
  { low, high, most }: Frame,
  { stray, under }: Pick<Crown, "stray" | "under">,
): boolean => {
  const out = Math.hypot(at.x, at.z);
  return (
    at.y >= low &&
    out <= most(at.y) * stray + high * 0.01 &&
    !(under && at.y < under.high * high && out < under.out * most(at.y))
  );
};
export const tipAt = (y: number, { low, high }: Frame, tip: Crown["tip"]): number =>
  tip ? Math.min(1, Math.max(0, ((y - low) / (high - low) - tip.from) / (1 - tip.from))) : 0;

const WAYS = [
  [0, 1, 0],
  ...Array.from({ length: 6 }, (_, k) => (k * Math.PI) / 3).flatMap((a) => [
    [Math.cos(a), 0.9, Math.sin(a)],
    [Math.cos(a + 0.5), 0.15, Math.sin(a + 0.5)],
  ]),
].map(([x, y, z]) => new Vector3(x, y, z).normalize());
export const openness = (spots: readonly Vector3[], high: number): number[] => {
  const cell = high * 0.035,
    grid = new Map<string, number>(),
    keyOf = (p: Vector3) => [p.x, p.y, p.z].map((v) => Math.round(v / cell)).join();
  for (const p of spots) grid.set(keyOf(p), (grid.get(keyOf(p)) ?? 0) + 1);
  const usual = spots.length / grid.size,
    met = (p: Vector3, way: Vector3): number =>
      Array.from({ length: 8 }, (_, k) =>
        Math.min(2, (grid.get(keyOf(p.clone().addScaledVector(way, (k + 1.5) * cell))) ?? 0) / usual),
      ).reduce((a, b) => a + b);
  return spots.map((p) => WAYS.reduce((sum, way) => sum + Math.exp(-met(p, way) * 0.42), 0) / WAYS.length);
};

const AROUND = 14,
  UP = 11;
const ranked = (sprays: readonly Spray[], frame: Frame, tip: Crown["tip"], seed: number): Ranked[] => {
  const { low, high, most } = frame,
    open = openness(
      sprays.map((s) => s.at),
      high,
    ),
    outOf = (at: Vector3) => Math.min(1, Math.hypot(at.x, at.z) / most(at.y)),
    sector = (at: Vector3) =>
      [
        Math.floor((Math.atan2(at.z, at.x) / Math.PI + 1) * (AROUND / 2)),
        Math.floor(((at.y - low) / (high - low)) * UP),
      ].join(),
    many = new Map<string, number>();
  for (const { at } of sprays) if (outOf(at) > 0.55) many.set(sector(at), (many.get(sector(at)) ?? 0) + 1);
  const full = sprays.length / (AROUND * UP);
  return sprays
    .map((s, k) => {
      const out = outOf(s.at),
        crowd = Math.max(0.15, (many.get(sector(s.at)) ?? 1) / full) ** 0.7,
        worth =
          (0.15 + out ** 2 / crowd) *
          (0.25 + tipAt(s.at.y, frame, tip) + most(s.at.y) / most(low + (high - low) * 0.32));
      return { ...s, seed: k, open: open[k], out, rank: hash(k * 1.7 + 3, k * 0.9 + seed) / worth };
    })
    .sort((a, b) => a.rank - b.rank);
};
const TOP = 0.4,
  EVER = 1.2;
const clumped = (one: Ranked, all: readonly Ranked[], near: number): Vector3 => {
  const beside = all.filter((q) => q.at.distanceToSquared(one.at) < near * near),
    middle = beside.reduce((sum, q) => sum.add(q.at), new Vector3()).divideScalar(beside.length);
  return one.at
    .clone()
    .sub(middle)
    .divideScalar(near * 0.5);
};
const shares = (values: readonly number[]): ((v: number) => number) => {
  const sorted = [...values].sort((a, b) => a - b);
  return (v) => sorted.findIndex((x) => x >= v) / sorted.length;
};
const backOf: Record<Crown["towards"], (at: Vector3, by: number, middle: Vector3) => Vector3> = {
  middle: (at, by, middle) => {
    const way = at.clone().sub(middle).normalize();
    return way.setY(way.y * (way.y > 0 ? TOP : 1)).multiplyScalar(by);
  },
  axis: ({ x, z }, by) => new Vector3(x, 0, z).clampLength(0, by),
};
export const crownOf = (
  sprays: readonly Spray[],
  frame: Frame,
  { cards, lie, tip, towards }: Crown,
  { level, seed, evergreen = 0 }: { level: string; seed: number; evergreen?: number },
): Soup => {
  const { low, high } = frame,
    near = level === "near",
    [most, size] = cards[level],
    spare = ((size - cards.near[1]) * high) / 2,
    middle = new Vector3(0, (low + high) / 2, 0),
    kept = ranked(sprays, frame, tip, seed).slice(0, most),
    share = shares(kept.map((s) => s.open)),
    own = near ? 1 : 0.25,
    clump = high * (near ? 0.07 : 0.11),
    out: Soup = { at: [], up: [], uv: [], ink: [], index: [] };
  if (near) kept.sort((a, b) => b.out - a.out);
  for (const one of kept) {
    const r = (n: number) => hash(one.seed * 0.71 + n * 9, one.seed * 1.3 + n) - 0.5,
      point = tipAt(one.at.y, frame, tip),
      away = new Vector3(one.at.x, (one.at.y - high * 0.45) * 0.8, one.at.z).normalize(),
      face = away
        .clone()
        .multiplyScalar(lie.out)
        .add(
          new Vector3(r(1) * 1.3 * lie.loose, (lie.up + r(2) * 0.9 * lie.loose) * (1 - point), r(3) * 1.3 * lie.loose),
        )
        .normalize(),
      along = one.along
        .clone()
        .add(new Vector3(0, -lie.hang * (1 - point) + point * 3, 0))
        .addScaledVector(away, 0.4);
    along.addScaledVector(face, -along.dot(face)).normalize();
    const side = new Vector3().crossVectors(along, face),
      big = high * size * (1 + 0.4 * r(4)) * (1 + ((tip?.size ?? 1) - 1) * point),
      spot = one.at.clone().sub(backOf[towards](one.at, spare, middle).multiplyScalar(1 - point)),
      lean = away
        .clone()
        .multiplyScalar(0.5)
        .addScaledVector(clumped(one, kept, clump), 1.35)
        .addScaledVector(face, 0.45 * own)
        .add(new Vector3(0, 0.12, 0)),
      first = out.at.length / 3;
    for (const [x, y] of CORNERS) {
      const bend = x * y > 0 ? -0.13 : 0.05,
        p = spot
          .clone()
          .addScaledVector(side, x * big)
          .addScaledVector(along, y * big)
          .addScaledVector(face, bend * big),
        up = lean
          .clone()
          .addScaledVector(side, x * 0.5 * own)
          .normalize();
      out.at.push(p.x, p.y, p.z);
      out.up.push(up.x, up.y, up.z);
      out.uv.push(x + 0.5, 0.5 - y);
      out.ink.push(share(one.open), Math.min(1, Math.max(0, p.y / high)), r(5) + 0.5 + evergreen * EVER);
    }
    out.index.push(first, first + 1, first + 3, first + 1, first + 2, first + 3);
  }
  return out;
};
const SPLIT = 6;
export const joined = (at: readonly number[], index: readonly number[], near: number): number[] => {
  const corner = (k: number) => new Vector3().fromArray(at, k * 3),
    spotsIn = (part: readonly number[]): Vector3[] =>
      part.flatMap((k, n) =>
        Array.from({ length: SPLIT }, (_, q) => corner(k).lerp(corner(part[n % 3 === 2 ? n - 2 : n + 1]), q / SPLIT)),
      ),
    parts = cardsIn(index, at.length / 3).map((part) => ({ part, spots: spotsIn(part) })),
    lowest = (spots: readonly Vector3[]) => Math.min(...spots.map((p) => p.y)),
    [trunk, ...rest] = parts.sort((a, b) => lowest(a.spots) - lowest(b.spots)),
    held = [trunk];
  let loose = rest;
  for (const { spots } of held) {
    const meets = ({ spots: own }: (typeof parts)[number]) =>
        own.some((p) => spots.some((q) => p.distanceToSquared(q) < near * near)),
      met = new Set(loose.filter(meets));
    held.push(...met);
    loose = loose.filter((one) => !met.has(one));
  }
  return held.flatMap(({ part }) => part);
};
export const flared = (p: Vector3, high: number, girth: number, foot: number, seed: number): Vector3 => {
  if (Math.hypot(p.x, p.z) >= girth * 1.3) return p;
  const low = Math.exp(-p.y / (high * 0.022)),
    k = (1 + foot * low) * (1 + 0.16 * low * Math.cos(Math.atan2(p.z, p.x) * 5 + seed));
  return p.set(p.x * k, p.y, p.z * k);
};
