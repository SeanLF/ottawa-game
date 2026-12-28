import { z } from "zod";
import { chance } from "../core/chance.ts";
import { bare } from "../houses/bare.ts";
import { box, dim, dyed, flat, type Frame, rect, sink, type Sink, type Tone } from "../houses/sink.ts";
import table from "./buildings.json" with { type: "json" };
import { stackOf, type Tower } from "./stack.ts";

const RoofKind = z.enum(["tank", "dish", "mast"]),
  StructureRow = z.strictObject({
    podium: z.number().min(0),
    shutters: z.int().min(0),
    awning: z.boolean(),
    ribs: z.int().min(0),
    pipes: z.int().min(0),
    units: z.int().min(0),
    balconies: z.int().min(0),
    roof: z.array(RoofKind),
  });
export type Structure = z.infer<typeof StructureRow>;
export interface Form {
  x: number;
  y: number;
  turn: number;
  w: number;
  d: number;
  base: number;
  height: number;
  seed: number;
}
export interface Tier {
  x: number;
  y: number;
  z: number;
  turn: number;
  w: number;
  d: number;
  h: number;
  seed: number;
}
const ROWS = z.array(StructureRow).parse(table),
  WALL = dyed("#252b2f", "concrete"),
  METAL = dyed("#454b4f", "metal"),
  DARK = dyed("#161a1c", "metal"),
  WOOD = dyed("#4b3d30", "boards"),
  CLOTH: readonly Tone[] = ["#7a332c", "#2f5560", "#7d6430", "#5a4a3e"].map((hex) => dyed(hex, "cloth"));
export const formOf = (tower: Tower): Form => {
  const [x, y, turn, w, d, foot, street, high] = tower;
  return { x, y, turn, w, d, base: foot, height: street + high - foot, seed: chance(x * 0.37, y * 0.61) };
};
export const tiersOf = (tower: Tower, form: Form): Tier[] => {
  const all = stackOf(tower)
    .filter((p) => p.w >= 8 && p.d >= 8 && p.h >= 6)
    .map(
      (p): Tier => ({
        x: p.x,
        y: p.y,
        z: p.z,
        turn: p.turn,
        w: p.w,
        d: p.d,
        h: p.h,
        seed: p.seed,
      }),
    )
    .sort((a, b) => a.z - b.z);
  return all.length ? all : [{ ...form, z: form.base, h: form.height, seed: form.seed }];
};
export const rowOf = (height: number, width: number, seed: number): Structure => {
  const at = Math.floor(chance(seed, height * 0.37 + width * 0.11, 11) * ROWS.length);
  return ROWS[at % ROWS.length];
};
const facesOf = (t: Tier): Frame[] => {
  const c = Math.cos(t.turn),
    s = Math.sin(t.turn),
    face = (nx: number, ny: number, half: number, long: number): Frame => ({
      ax: t.x + nx * half + ny * (long / 2),
      ay: t.y + ny * half - nx * (long / 2),
      dx: -ny,
      dy: nx,
      base: t.z,
      long,
      top: t.h,
    });
  return [face(-s, c, t.d / 2, t.w), face(s, -c, t.d / 2, t.w), face(c, s, t.w / 2, t.d), face(-c, -s, t.w / 2, t.d)];
};
const pick = <T>(all: readonly T[], count: number, seed: number): T[] =>
  all
    .map((item, k) => ({ item, order: chance(seed, k + 1, 5) }))
    .sort((a, b) => a.order - b.order)
    .slice(0, Math.max(0, Math.min(count, all.length)))
    .map(({ item }) => item);
const podium = (s: Sink, tier: Tier, faces: Frame[], row: Structure, seed: number) => {
  const band = Math.min(row.podium, tier.h * 0.5),
    cloth = CLOTH[Math.floor(chance(seed, 9) * CLOTH.length) % CLOTH.length],
    fronts = pick(faces, Math.max(row.shutters, row.awning ? 1 : 0), seed + 2);
  for (const f of fronts.slice(0, row.shutters)) {
    const long = f.long,
      w = Math.min(1.3, long * 0.2),
      at = [long * 0.3, long * 0.7];
    for (const u of at) box(s, f, u - w / 2, u + w / 2, 0.2, Math.max(0.6, band * 0.85), 0.02, 0.14, DARK);
  }
  if (!row.awning) return;
  for (const f of fronts) {
    const long = f.long;
    if (long <= 4) continue;
    const low = Math.max(0.5, band * 0.55),
      high = Math.min(tier.h - 0.2, band + 0.5);
    if (high <= low) continue;
    flat(
      s,
      f,
      [
        [long * 0.16, low, 0.85],
        [long * 0.84, low, 0.85],
        [long * 0.84, high, 0.02],
        [long * 0.16, high, 0.02],
      ],
      cloth,
      true,
    );
    rect(s, f, long * 0.16, long * 0.84, low - 0.16, low, 0.85, dim(cloth, 0.8));
  }
};
const ribs = (s: Sink, tier: Tier, faces: Frame[], row: Structure, selected: readonly number[]) => {
  if (tier.h < 6) return;
  for (const k of selected) {
    const f = faces[k];
    if (!f || f.long < 4) continue;
    for (let n = 1; n <= row.ribs; n += 1) {
      const u = (f.long * n) / (row.ribs + 1);
      box(s, f, u - 0.18, u + 0.18, 0.1, tier.h - 0.1, 0, 0.28, METAL);
    }
  }
};
const units = (s: Sink, tier: Tier, faces: Frame[], row: Structure, seed: number) => {
  if (tier.h < 3) return;
  for (const f of pick(faces, row.units, seed + 7)) {
    if (f.long < 3) continue;
    const u = f.long * (0.3 + 0.4 * chance(seed, f.long + 3)),
      v = Math.min(tier.h - 1.2, Math.max(0.5, tier.h * 0.55));
    box(s, f, u - 0.5, u + 0.5, v, v + 0.7, 0, 0.6, METAL);
    for (let k = 0; k < 3; k += 1) rect(s, f, u - 0.4, u + 0.4, v + 0.1 + k * 0.18, v + 0.17 + k * 0.18, 0.604, DARK);
  }
};
const services = (s: Sink, tier: Tier, faces: Frame[], row: Structure, seed: number) => {
  if (!row.pipes || tier.h < 3) return;
  const top = Math.min(tier.h, 12);
  for (const f of pick(faces, Math.min(row.pipes, 2), seed + 13)) {
    if (f.long < 2) continue;
    const span = Math.min(f.long - 0.8, 10),
      u0 = (f.long - span) / 2;
    bare(s, f, { u0, u1: u0 + span, low: 0, high: top, made: "concrete", seed: seed + f.long }, WALL);
  }
};
const balconies = (s: Sink, tiers: readonly Tier[], row: Structure, seed: number) => {
  if (!row.balconies) return;
  const usable = tiers.filter((t) => t.h >= 9);
  if (!usable.length) return;
  for (let k = 0; k < row.balconies; k += 1) {
    const tier = usable[Math.floor(chance(seed + k * 17, tierKey(usable), 3) * usable.length) % usable.length],
      faces = facesOf(tier),
      f = pick(faces, 1, seed + k * 5 + 21)[0];
    if (!f || f.long < 5) continue;
    const levels = 2 + Math.floor(chance(seed, k + 4, 9) * 2),
      gap = Math.min(3.2, tier.h / (levels + 1)),
      u0 = f.long * 0.28,
      u1 = f.long * 0.72;
    for (let n = 0; n < levels; n += 1) {
      const v = 1.5 + n * gap;
      if (v + 1.1 > tier.h) break;
      box(s, f, u0, u1, v - 0.16, v, 0, 0.9, WALL);
      box(s, f, u0, u1, v + 0.9, v + 1, 0.82, 0.9, DARK);
      for (const u of [u0, u1]) box(s, f, u - 0.04, u + 0.04, v, v + 1, 0, 0.88, DARK);
    }
  }
};
const tierKey = (tiers: readonly Tier[]): number => tiers.reduce((n, t) => n + t.x + t.y + t.w, 0);
const roofFrame = (tier: Tier, lx: number, ly: number, top: number): Frame => {
  const c = Math.cos(tier.turn),
    s = Math.sin(tier.turn);
  return {
    ax: tier.x + c * lx - s * ly,
    ay: tier.y + s * lx + c * ly,
    dx: c,
    dy: s,
    base: tier.z + tier.h,
    long: 1,
    top,
  };
};
const roofEdge = (s: Sink, tier: Tier) => {
  for (const f of facesOf(tier)) box(s, f, 0, f.long, Math.max(0, tier.h - 0.8), tier.h + 0.5, 0, 0.22, METAL);
};
const tank = (s: Sink, tier: Tier, lx: number, ly: number) => {
  const r = Math.min(1.1, Math.max(0.7, Math.min(tier.w, tier.d) * 0.08)),
    high = Math.max(1.6, r * 2),
    f = roofFrame(tier, lx, ly, 1 + high + 0.24);
  for (const u of [-r * 0.7, r * 0.7])
    for (const d of [-r * 0.7, r * 0.7]) box(s, f, u - 0.07, u + 0.07, 0, 1.1, d - 0.07, d + 0.07, DARK);
  box(s, f, -r, r, 1, 1 + high, -r, r, WOOD);
  box(s, f, -r * 1.08, r * 1.08, 1 + high, 1 + high + 0.24, -r * 1.08, r * 1.08, METAL);
};
const dish = (s: Sink, tier: Tier, lx: number, ly: number) => {
  const f = roofFrame(tier, lx, ly, 2);
  box(s, f, -0.09, 0.09, 0, 1.7, -0.09, 0.09, METAL);
  box(s, f, -0.35, 0.35, 0, 0.16, -0.35, 0.35, DARK);
  flat(
    s,
    f,
    [
      [-0.7, 1.1, 0],
      [0.7, 1.1, 0],
      [0.7, 2, 0.6],
      [-0.7, 2, 0.6],
    ],
    METAL,
    true,
  );
};
const mast = (s: Sink, tier: Tier, lx: number, ly: number) => {
  const high = 4 + 4 * Math.min(1, Math.max(0, tier.h / 200)) + 2 * chance(tier.seed, 3),
    f = roofFrame(tier, lx, ly, high + 0.35);
  box(s, f, -0.12, 0.12, 0, high, -0.12, 0.12, METAL);
  for (const v of [high * 0.6, high * 0.82]) box(s, f, -0.7, 0.7, v, v + 0.1, -0.06, 0.06, DARK);
  box(s, f, -0.2, 0.2, high, high + 0.35, -0.2, 0.2, DARK);
};
const roofItems = (s: Sink, tier: Tier, row: Structure) => {
  roofEdge(s, tier);
  const mx = Math.max(0.8, tier.w / 2 - 1.4),
    my = Math.max(0.8, tier.d / 2 - 1.4),
    place = (lx: number, ly: number): readonly [number, number] => [
      Math.max(-mx, Math.min(mx, lx)),
      Math.max(-my, Math.min(my, ly)),
    ];
  for (const kind of row.roof) {
    if (kind === "tank") {
      const [lx, ly] = place(-tier.w * 0.18, tier.d * 0.12);
      tank(s, tier, lx, ly);
    } else if (kind === "dish") {
      const [lx, ly] = place(tier.w * 0.2, -tier.d * 0.12);
      dish(s, tier, lx, ly);
    } else {
      const [lx, ly] = place(tier.w * 0.08, tier.d * 0.2);
      mast(s, tier, lx, ly);
    }
  }
};
export const structureOf = (form: Form, tiers: readonly Tier[], row: Structure): Sink => {
  const s = sink(),
    usable = tiers.filter((t) => t.w > 0 && t.d > 0 && t.h > 0).sort((a, b) => a.z - b.z);
  if (!usable.length) return s;
  const low = usable[0],
    top = usable[usable.length - 1],
    faces = facesOf(low),
    ribSides = pick([0, 1, 2, 3], 2, form.seed + 31),
    seed = form.seed;
  podium(s, low, faces, row, seed);
  services(s, low, faces, row, seed);
  for (const tier of usable) ribs(s, tier, facesOf(tier), row, ribSides);
  units(s, low, faces, row, seed);
  balconies(s, usable, row, seed);
  roofItems(s, top, row);
  return s;
};
