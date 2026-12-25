import table from "./basin.json" with { type: "json" };
import ohm from "./ohm.json" with { type: "json" };

type Height = (x: number, y: number) => number | null;
const { name, level, bed, quay, boards, slope } = table, flat = ohm.waters.find((w) => w.name === name)?.line ?? [], CELL = 128, REACH = 36, EVEN = 2.4, UNDER = 1.5, STEP = 0.22;
export const LEVEL = level;
/** The outline of the canal basin of 1893, without its last point, which is its first. */
export const ring: readonly (readonly [x: number, y: number])[] = Array.from({ length: Math.max(0, flat.length / 2 - 1) }, (_, k) => [flat[k * 2], flat[k * 2 + 1]] as const);
const xs = ring.map(([x]) => x), ys = ring.map(([, y]) => y), box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
const within = (x: number, y: number, room: number): boolean => x > box[0] - room && x < box[1] + room && y > box[2] - room && y < box[3] + room;
/** Is this in the basin? */
export const holds = (x: number, y: number): boolean => { if (!within(x, y, 0)) return false; let inside = false; ring.forEach(([bx, by], k) => { const [ax, ay] = ring[(k + ring.length - 1) % ring.length]; if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside; }); return inside; };
/** Metres to the edge of the basin. */
export const toRing = (x: number, y: number): number => ring.reduce((least, [bx, by], k) => { const [ax, ay] = ring[(k + ring.length - 1) % ring.length], ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); return Math.min(least, Math.hypot(ax + ex * t - x, ay + ey * t - y)); }, Infinity);
/** Is this in the basin, or on the quay up to so many metres from it? */
export const quayside = (x: number, y: number, room: number): boolean => holds(x, y) || (within(x, y, room) && toRing(x, y) < room);
/** Does the basin or the slope to it reach into this block? */
export const basined = (i: number, j: number): boolean => (i + 1) * CELL > box[0] - REACH && i * CELL < box[1] + REACH && (j + 1) * CELL > box[2] - REACH && j * CELL < box[3] + REACH;
/** The ground with the basin dug into it, a little wider than its outline because the boards of the quay hide that, and level with the quay round it. What lies under the water of the canal already stays. */
export const docked = (height: Height): Height => (x, y) => {
  const z = height(x, y);
  if (z === null || !within(x, y, REACH)) return z;
  const off = holds(x, y) ? 0 : toRing(x, y), more = Math.max(0, off - boards - EVEN) * slope;
  if (off < UNDER) return Math.min(z, bed);
  return z < level - 0.4 ? z : Math.max(quay - STEP - more, Math.min(quay - STEP + more, z));
};
