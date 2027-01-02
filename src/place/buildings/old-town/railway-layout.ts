import { Line3, Vector3 } from "three";
import ohm from "./bake-historic-rail.json" with { type: "json" };
import { bygone } from "./old-town-state.ts";

type Height = (x: number, y: number) => number | null;
export interface Tie {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  s: number;
}
export interface Beside {
  off: number;
  x: number;
  y: number;
  z: number;
}
export const FOOT = 0.34;
const LIFT = 2.4;
export const BED = 2.7;
const STRIP = 4.5,
  LEVEL = 4.4,
  SIDE = 1.6,
  RAMP = 8,
  KERB = 2.6,
  FLUSH = 0.07,
  REACH = 26,
  CELL = 128;
export const lines: readonly (readonly Tie[])[] = ohm.rails.map((run) => {
  const n = run.length / 3,
    at = (k: number): number[] => run.slice(k * 3, k * 3 + 3);
  let s = 0;
  return Array.from({ length: n }, (_, k): Tie => {
    const [x, y, z] = at(k),
      [ax, ay] = at(Math.max(0, k - 1)),
      [bx, by] = at(Math.min(n - 1, k + 1)),
      l = Math.hypot(bx - ax, by - ay) || 1;
    if (k) s += Math.hypot(x - ax, y - ay);
    return { x, y, z, nx: -(by - ay) / l, ny: (bx - ax) / l, s };
  });
});
type Piece = readonly [a: Tie, b: Tie];
const pieces = lines.flatMap((line) => line.slice(1).map((b, k): Piece => [line[k], b]));
const sorted = (room: number, wide: number) => {
  const cells = new Map<string, Piece[]>();
  for (const p of pieces) {
    const [a, b] = p;
    for (
      let i = Math.floor((Math.min(a.x, b.x) - room) / wide);
      i <= Math.floor((Math.max(a.x, b.x) + room) / wide);
      i += 1
    )
      for (
        let j = Math.floor((Math.min(a.y, b.y) - room) / wide);
        j <= Math.floor((Math.max(a.y, b.y) + room) / wide);
        j += 1
      ) {
        const at = `${i},${j}`,
          had = cells.get(at);
        if (had) had.push(p);
        else cells.set(at, [p]);
      }
  }
  return (x: number, y: number): readonly Piece[] => cells.get(`${Math.floor(x / wide)},${Math.floor(y / wide)}`) ?? [];
};
const nearest = (list: readonly Piece[], x: number, y: number): Beside | null => {
  let best: Beside | null = null;
  for (const [a, b] of list) {
    const ex = b.x - a.x,
      ey = b.y - a.y,
      t = Math.max(0, Math.min(1, ((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey || 1))),
      px = a.x + ex * t,
      py = a.y + ey * t,
      off = Math.hypot(x - px, y - py);
    if (off < (best?.off ?? Infinity)) best = { off, x: px, y: py, z: a.z + (b.z - a.z) * t };
  }
  return best;
};
const close = sorted(STRIP, 16),
  wide = sorted(REACH, 32),
  touched = sorted(REACH, CELL);
export const railed = (i: number, j: number): boolean => touched((i + 0.5) * CELL, (j + 0.5) * CELL).length > 0;
export const onRailway = (x: number, y: number, room = 0): boolean =>
  (nearest((room ? wide : close)(x, y), x, y)?.off ?? Infinity) < STRIP + room;
const side = new Line3(new Vector3(), new Vector3()),
  track = new Line3(new Vector3(), new Vector3());
export const railwayIn = (outline: readonly (readonly [number, number])[], room = STRIP): boolean =>
  [...new Set(outline.flatMap(([x, y]) => touched(x, y)))].some(([a, b]) => {
    track.start.set(a.x, a.y, 0);
    track.end.set(b.x, b.y, 0);
    return outline.some(([x, y], k) => {
      side.start.set(x, y, 0);
      side.end.set(...outline[(k + 1) % outline.length], 0);
      return side.distanceSqToLine3(track) < room * room;
    });
  });
bygone.track = onRailway;
export const graded =
  (height: Height): Height =>
  (x, y) => {
    const z = height(x, y),
      at = z === null ? null : nearest(wide(x, y), x, y);
    if (z === null || !at || at.off > REACH) return z;
    const street = (bygone.net?.near(x, y)?.off ?? Infinity) < KERB,
      bed = at.z - (street ? FLUSH : FOOT),
      more = Math.max(0, at.off - LEVEL) / (street ? RAMP : SIDE);
    return z > bed + more ? bed + more : at.z - (height(at.x, at.y) ?? z) > LIFT ? z : Math.max(z, bed - more);
  };
