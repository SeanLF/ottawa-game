import type { Wall } from "./footprint-shapes.ts";
import type { sheet } from "./mesh-sheet.ts";
import { bays } from "./roof-details.ts";

type Sheet = ReturnType<typeof sheet>;
export interface Front {
  look: string;
  smooth: string;
  tone: number[];
  trim: number[];
  base: number;
  rock: number[];
  sill: number;
  storey: number;
  tall: number;
  pitch: number;
  corner: number;
  wide: number;
  lights: number[];
  gap: number;
  strip?: boolean;
  spandrel?: number[];
  courses: number[];
  cornice: number;
  crest?: { above: number; look: string; tone: number[] };
  arch?: { at: number[]; face: number; wide: number; spring: number };
}
export interface Hole {
  u0: number;
  u1: number;
  z0: number;
  z1: number;
}
export interface Skip {
  u0: number;
  u1: number;
  z1: number;
}
interface Group extends Hole {
  splits: number[];
}
const HEAD = 0.3,
  DEEP = 0.25;

export const floorsOf = ({ sill, storey, tall }: Front, low: number, top: number): number[] =>
  Array.from({ length: Math.max(0, Math.floor((top - HEAD - tall - sill) / storey) + 1) }, (_, k) => sill + k * storey)
    .filter((z) => z > low + 0.2)
    .map((z) => +z.toFixed(3));

const bay = (front: Front, middle: number, each: number, many: number): Group | null => {
  const { wide, lights, gap } = front,
    light = (wide - gap * (lights[0] - 1)) / lights[0],
    span = Math.min(each - 0.3, many * light + (many - 1) * gap),
    one = (span - (many - 1) * gap) / many;
  if (one < 0.35) return null;
  const u0 = middle - span / 2,
    splits = Array.from({ length: many - 1 }, (_, n) => u0 + (n + 1) * one + n * gap);
  return { u0, u1: middle + span / 2, z0: 0, z1: 0, splits };
};
const storeys = ({ strip, tall }: Front, floors: number[]): number[][] => {
  if (!floors.length) return [];
  if (strip) return [[floors[0], floors[floors.length - 1] + tall]];
  return floors.map((z) => [z, +(z + tall).toFixed(3)]);
};
const clearOfDoors = (front: Front, g: Group, floors: number[], skips: Skip[]): Group | null => {
  const foot = skips.reduce((z, s) => (g.u1 > s.u0 && g.u0 < s.u1 && z < s.z1 ? s.z1 : z), g.z0);
  if (foot === g.z0) return g;
  const from = front.strip ? floors.find((z) => z >= foot) : undefined;
  return from === undefined ? null : { ...g, z0: from };
};
const lightsOf = ({ u0, u1, z0, z1, splits }: Group, gap: number): Hole[] =>
  [u0, ...splits.map((u) => u + gap)].map((from, n) => ({ u0: from, u1: splits[n] ?? u1, z0, z1 }));
export const frontage = (front: Front, long: number, low: number, top: number, skips: Skip[] = []) => {
  const { corner, pitch, wide, lights } = front,
    room = long - corner * 2,
    floors = floorsOf(front, low, top),
    count = room < wide / lights[0] ? 0 : Math.max(1, Math.round(room / pitch)),
    rows = storeys(front, floors);
  const groups = Array.from({ length: count }, (_, k) => {
    const made = bay(front, corner + (room / count) * (k + 0.5), room / count, lights[k % lights.length]);
    return made ? rows.map(([z0, z1]) => clearOfDoors(front, { ...made, z0, z1 }, floors, skips)) : [];
  })
    .flat()
    .filter((g) => g !== null);
  return { holes: groups.flatMap((g) => lightsOf(g, front.gap)), groups, floors };
};

const along = (w: Wall) => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
const level = (w: Wall) => Math.abs(w.a[2] - w.b[2]) < 0.05 && Math.abs(w.down[0] - w.down[1]) < 0.05;
const joins = (p: Wall, q: Wall) =>
  level(p) &&
  level(q) &&
  Math.hypot(p.b[0] - q.a[0], p.b[1] - q.a[1]) < 0.2 &&
  p.n[0] * q.n[0] + p.n[1] * q.n[1] > 0.999 &&
  Math.abs(p.b[2] - q.a[2]) < 0.3 &&
  Math.abs(p.down[1] - q.down[0]) < 0.3;
export const merged = (walls: Wall[]): Wall[] => {
  const out = [...walls];
  for (let k = 0; k < out.length; k += 1) {
    const next = out.findIndex((q, n) => n !== k && joins(out[k], q));
    if (next < 0) continue;
    const q = out[next];
    out[k] = { ...out[k], b: q.b, down: [out[k].down[0], q.down[1]] };
    out.splice(next, 1);
    k = -1;
  }
  return out;
};

const placed = (w: Wall) => {
  const long = along(w),
    way = [(w.b[0] - w.a[0]) / long, (w.b[1] - w.a[1]) / long];
  return (u: number, out: number, z: number) => [
    w.a[0] + way[0] * u + w.n[0] * out,
    w.a[1] + way[1] * u + w.n[1] * out,
    z,
  ];
};
type At = ReturnType<typeof placed>;
const slab = (s: Sheet, at: At, [u0, u1, z0, z1]: number[], out: number, [look, tone]: [string, number[]]) => {
  const flat = [
      [0, 0, u1 - u0, 0],
      [u1 - u0, 0, u1 - u0, 0],
      [u1 - u0, out, u1 - u0, 0],
      [0, out, u1 - u0, 0],
    ],
    n = [at(0, 1, 0)[0] - at(0, 0, 0)[0], at(0, 1, 0)[1] - at(0, 0, 0)[1], 0];
  s.put("solid", [at(u0, out, z0), at(u1, out, z0), at(u1, out, z1), at(u0, out, z1)], n, flat, look, tone);
  s.put("solid", [at(u0, 0, z1), at(u0, out, z1), at(u1, out, z1), at(u1, 0, z1)], [0, 0, 1], flat, look, tone);
  s.put("solid", [at(u0, 0, z0), at(u1, 0, z0), at(u1, out, z0), at(u0, out, z0)], [0, 0, -1], flat, look, tone);
};
const trimmed = (s: Sheet, at: At, g: Group, front: Front) => {
  const trim = (box: number[], out: number) => slab(s, at, box, out, [front.smooth, front.trim]);
  trim([g.u0 - 0.18, g.u1 + 0.18, g.z0 - 0.18, g.z0], 0.14);
  if (front.strip) {
    for (let z = g.z0 + front.tall; z < g.z1 - 0.3; z += front.storey)
      slab(s, at, [g.u0, g.u1, z, z + front.storey - front.tall], 0.02 - DEEP, ["steel", front.spandrel ?? front.trim]);
    trim([g.u0 - 0.14, g.u1 + 0.14, g.z1, g.z1 + 0.22], 0.09);
    return;
  }
  trim([g.u0 - 0.18, g.u1 + 0.18, g.z1, g.z1 + 0.22], 0.08);
  for (const u of [g.u0 - 0.14, g.u1]) trim([u, u + 0.14, g.z0, g.z1], 0.04);
  for (const u of g.splits) trim([u, u + front.gap, g.z0, g.z1], 0.03);
};
const skipsOf = (w: Wall, doors: { at: number[]; wide: number; to: number; frame?: number }[]): Skip[] => {
  const long = along(w),
    way = [(w.b[0] - w.a[0]) / long, (w.b[1] - w.a[1]) / long];
  return doors.flatMap(({ at, wide, to, frame = 0.8 }) => {
    const [x, y] = [at[0] - w.a[0], at[1] - w.a[1]],
      u = x * way[0] + y * way[1],
      half = wide / 2 + frame + 0.3;
    return Math.abs(x * w.n[0] + y * w.n[1]) < 0.8 && u > -half && u < long + half
      ? [{ u0: u - half, u1: u + half, z1: to + frame + 0.4 }]
      : [];
  });
};
export const front = (s: Sheet, w: Wall, rule: Front, doors: Parameters<typeof skipsOf>[1], detail: boolean) => {
  const long = along(w),
    low = Math.max(...w.down),
    top = Math.min(w.a[2], w.b[2]),
    ways = rule.arch ? [...doors, { ...rule.arch, to: rule.arch.spring + rule.arch.wide / 2 }] : doors,
    { holes, groups } = frontage(rule, long, low, top, skipsOf(w, ways)),
    at = placed(w);
  bays(
    s,
    w,
    holes.map((h) => ({
      first: (h.u0 + h.u1) / 2 - long / 2,
      wide: h.u1 - h.u0,
      from: h.z0,
      to: h.z1,
      deep: DEEP,
      look: "pane",
    })),
    { look: rule.look, tone: rule.tone, detail, mid: true },
  );
  for (const g of groups) trimmed(s, at, g, rule);
  if (long < 1.5 || !level(w)) return;
  if (low < rule.base - 0.5) slab(s, at, [0, long, Math.max(low, -1), rule.base], 0.16, ["masonry:0", rule.rock]);
  for (const z of [rule.base, ...rule.courses])
    if (z > low && z < top - 0.5) slab(s, at, [0, long, z, z + 0.22], 0.24, [rule.smooth, rule.trim]);
  if (top > low + 2) {
    slab(s, at, [-0.1, long + 0.1, top - 0.45, top - 0.2], 0.25, [rule.smooth, rule.trim]);
    slab(s, at, [-0.1, long + 0.1, top - 0.2, top + 0.05], rule.cornice, [rule.smooth, rule.trim]);
  }
};
export const archway = (s: Sheet, { at: [x, y], face, wide, spring }: NonNullable<Front["arch"]>, rule: Front) => {
  const t = (face * Math.PI) / 180,
    n = [Math.cos(t), Math.sin(t), 0],
    half = wide / 2,
    at = (u: number, out: number, z: number) => [x + n[0] * out - n[1] * u, y + n[1] * out + n[0] * u, z],
    round = (k: number, r: number) => [Math.cos((k / 10) * Math.PI) * r, spring + Math.sin((k / 10) * Math.PI) * r],
    dark = [0.03, 0.02, 0.015],
    flat = [0, 1, 2, 3].map(() => [0, 0, 1e6, 0]);
  s.put(
    "solid",
    [at(-half, 0.3, -1), at(half, 0.3, -1), at(half, 0.3, spring), at(-half, 0.3, spring)],
    n,
    flat,
    "flat",
    dark,
  );
  for (let k = 0; k < 10; k += 1) {
    const [u, z] = round(k, half),
      [v, q] = round(k + 1, half),
      [c, d] = round(k, half + 0.35),
      [e, f] = round(k + 1, half + 0.35);
    s.put("solid", [at(0, 0.3, spring), at(u, 0.3, z), at(v, 0.3, q)], n, flat, "flat", dark);
    s.bar(at(c, 0.35, d), at(e, 0.35, f), 0.6, rule.smooth, n, 0.7, rule.trim);
  }
  for (const u of [-half - 0.35, half + 0.35])
    s.bar(at(u, 0.35, -1), at(u, 0.35, spring), 0.6, rule.smooth, n, 0.7, rule.trim);
};
