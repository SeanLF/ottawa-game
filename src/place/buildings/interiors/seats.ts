import type { BufferGeometry } from "three";
import { Mason } from "./geometry-builder.ts";
import data from "./seats.json" with { type: "json" };
import type { Tint } from "./triangle-buffer.ts";

export type SeatKind = "chair" | "stool" | "booth" | "pew" | "sofa" | "bench-back" | "bench-flat";
type Range = readonly [number, number];
interface Row {
  width: number;
  depth: number;
  seatHeight: number;
  backHeight: number;
  backLean: number;
  fill: "slats" | "cushion";
  legs: "post" | "sled" | "pedestal" | "wall";
  arms: boolean;
  seatThick: number;
  backThick: number;
  legThick: number;
  posts: number;
  slats: number;
  armThick: number;
  armLow: number;
  armHeight: number;
  colours: number[][];
}
interface Finish {
  cloth: Tint;
  frame: Tint;
  dark: Tint;
  legThick: number;
  lean: number;
}
interface Volume {
  x: Range;
  z: Range;
  top: number;
}
export interface Setting {
  as?: string;
  at: readonly [number, number];
  turn: number;
  z: number;
  wide?: number;
  deep?: number;
  backScale?: number;
}
const ROWS = data as Record<SeatKind, Row>;
export const kinds = Object.keys(ROWS) as SeatKind[];

const roll = (seed: number, salt: number): number => {
  let x = (Math.imul(seed | 0, 374761393) + Math.imul(salt + 1, 668265263)) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967295;
};

const tone = (colour: Tint, k: number): Tint => [
  Math.min(1, colour[0] * k),
  Math.min(1, colour[1] * k),
  Math.min(1, colour[2] * k),
];

const finishOf = (row: Row, seed: number): Finish => {
  const n = row.colours.length;
  const raw = row.colours[((seed % n) + n) % n];
  const base: Tint = [raw[0], raw[1], raw[2]];
  const shade = 0.92 + roll(seed, 2) * 0.16;
  const cloth = tone(base, shade);
  return {
    cloth,
    frame: tone(base, shade * 0.58),
    dark: tone(base, shade * 0.3),
    legThick: row.legThick * (0.9 + roll(seed, 3) * 0.2),
    lean: row.backLean * (0.85 + roll(seed, 4) * 0.3),
  };
};

const box = (m: Mason, x: Range, y: Range, z: Range, tint: Tint): void => {
  m.block([0, 0], -Math.PI / 2, [z[0], z[1]], [x[0], x[1]], [y[0], y[1]], tint);
};

const topOf = (m: Mason, row: Row, f: Finish, x: Range, z: Range): void => {
  const low = row.seatHeight - row.seatThick;
  if (row.fill === "cushion") {
    const split = low + row.seatThick * 0.35;
    box(m, x, [low, split], z, f.frame);
    box(m, x, [split, row.seatHeight], z, f.cloth);
    return;
  }
  box(m, x, [low, row.seatHeight], z, f.cloth);
};

const backOf = (m: Mason, row: Row, f: Finish, x: Range, dir: number): void => {
  const rise = row.backHeight - row.seatHeight;
  if (rise <= 0.04) return;
  const outer = (dir * row.depth) / 2;
  const top = outer - (dir * row.backThick) / 2;
  const count = row.fill === "slats" ? Math.max(1, row.slats) : 1;
  const slot = rise / count;
  const gap = row.fill === "slats" ? slot * 0.22 : 0;
  for (let k = 0; k < count; k += 1) {
    const y0 = row.seatHeight + slot * k + (k ? gap / 2 : 0);
    const y1 = row.seatHeight + slot * (k + 1) - (k < count - 1 ? gap / 2 : 0);
    const zc = top - dir * f.lean * (1 - (k + 0.5) / count);
    box(m, x, [y0, y1], [zc - row.backThick / 2, zc + row.backThick / 2], f.cloth);
  }
};

const support = (m: Mason, row: Row, f: Finish, vol: Volume): void => {
  const [x0, x1] = vol.x;
  const [z0, z1] = vol.z;
  const t = f.legThick;
  const high = vol.top;
  if (row.legs === "post") {
    const count = Math.max(2, row.posts);
    for (let k = 0; k < count; k += 1) {
      const x = x0 + t / 2 + ((x1 - x0 - t) * k) / (count - 1);
      for (const z of [z0 + t / 2, z1 - t / 2])
        box(m, [x - t / 2, x + t / 2], [0, high], [z - t / 2, z + t / 2], f.frame);
    }
    return;
  }
  if (row.legs === "sled") {
    box(m, [x0, x0 + t], [0, high], [z0, z1], f.frame);
    box(m, [x1 - t, x1], [0, high], [z0, z1], f.frame);
    return;
  }
  if (row.legs === "pedestal") {
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const baseX = (x1 - x0) * 0.5;
    const baseZ = (z1 - z0) * 0.5;
    box(m, [cx - baseX / 2, cx + baseX / 2], [0, t], [cz - baseZ / 2, cz + baseZ / 2], f.frame);
    box(m, [cx - t / 2, cx + t / 2], [t, high], [cz - t / 2, cz + t / 2], f.frame);
    return;
  }
  box(m, [x0, x1], [0, high], [z0, z1], f.frame);
};

const stool = (m: Mason, row: Row, f: Finish): void => {
  const r = row.width / 2;
  const foot = r * 0.9;
  const stem = Math.max(0.02, f.legThick * 0.75);
  const floor = row.seatHeight - row.seatThick;
  m.turned(
    [0, 0],
    0,
    [
      [foot * 0.9, 0],
      [foot, row.seatThick * 0.22],
      [foot * 0.92, row.seatThick * 0.45],
      [stem * 1.8, row.seatThick],
      [stem, row.seatThick * 1.6],
      [stem, floor * 0.82],
      [stem * 2.1, floor],
    ],
    f.frame,
    12,
  );
  m.turned(
    [0, 0],
    floor,
    [
      [r, 0],
      [r, row.seatThick],
      [0, row.seatThick],
    ],
    f.cloth,
    16,
  );
};

const build = (kind: SeatKind, seed: number): Mason => {
  const row = ROWS[kind];
  const f = finishOf(row, seed);
  const m = new Mason();
  if (kind === "stool") {
    stool(m, row, f);
    return m;
  }
  const arm = row.arms ? row.armThick : 0;
  const full: Range = [-row.width / 2, row.width / 2];
  const inner: Range = row.arms ? [full[0] + arm, full[1] - arm] : full;
  const z: Range = [-row.depth / 2, row.depth / 2];
  const underside = row.seatHeight - row.seatThick;
  support(m, row, f, { x: full, z, top: underside });
  topOf(m, row, f, inner, z);
  backOf(m, row, f, inner, -1);
  if (row.arms) {
    box(m, [full[0], inner[0]], [row.armLow, row.armHeight], z, f.frame);
    box(m, [inner[1], full[1]], [row.armLow, row.armHeight], z, f.frame);
  }
  return m;
};

export const seat = (kind: SeatKind, seed: number): BufferGeometry => build(kind, seed).geometry();

export const putSeat = (into: Mason, kind: SeatKind, seed: number, setting: Setting): boolean => {
  const row = ROWS[kind];
  if (into.seats?.(setting.as ?? kind, setting, row)) return true;
  const m = build(kind, seed);
  const sx = setting.wide === undefined ? 1 : setting.wide / row.width;
  const sz = setting.deep === undefined ? 1 : setting.deep / row.depth;
  const c = Math.cos(setting.turn);
  const s = Math.sin(setting.turn);
  const [ox, oy] = setting.at;
  const o = into.at.length / 3;
  const k = setting.backScale ?? 1;
  for (let i = 0; i < m.at.length; i += 3) {
    const px = m.at[i] * sx;
    const py = m.at[i + 1];
    const sy = py <= row.seatHeight ? py : row.seatHeight + (py - row.seatHeight) * k;
    const pz = m.at[i + 2] * sz;
    const planX = ox + c * pz - s * px;
    const planY = oy + s * pz + c * px;
    into.at.push(planX, setting.z + sy, -planY);
  }
  for (const v of m.uv) into.uv.push(v);
  for (const v of m.ink) into.ink.push(v);
  for (const v of m.index) into.index.push(o + v);
  return false;
};
