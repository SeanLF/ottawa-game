import { z } from "zod";
import type { Kerb } from "../../ground/roads/road-network.ts";

const pair = z.tuple([z.number().finite(), z.number().finite()]);
const embassy = z.object({
  name: z.string(),
  country: z.string().regex(/^[a-z]{2}$/),
  x: z.number().finite(),
  y: z.number().finite(),
  own: z.number().int().nullable(),
  ring: z.array(pair).min(4),
  source: z.url(),
  decision: z.string(),
});
export const catalogue = z.object({
  included: z.array(embassy),
  excluded: z.array(z.object({ name: z.string(), source: z.url(), reason: z.string() })),
});
export type Embassy = z.infer<typeof embassy>;
export interface Ground {
  solid: (x: number, y: number) => boolean;
  height: (x: number, y: number) => number | null;
  wet: (x: number, y: number) => number | null;
  track: (x: number, y: number, r: number) => boolean;
  posts: (x: number, y: number, r: number) => readonly { x: number; y: number; r: number }[];
}
type Kerbs = (x: number, y: number) => Kerb | null;
const ROOM = 0.7;
const onRoad = (x: number, y: number, kerb: Kerbs): boolean => (kerb(x, y)?.off ?? Infinity) < 3;
const free = (x: number, y: number, land: Ground, room: number): number | null => {
  const z = land.height(x, y);
  if (z === null || land.wet(x, y) !== null || land.track(x, y, room)) return null;
  for (const [dx, dy] of [
    [0, 0],
    [room, 0],
    [-room, 0],
    [0, room],
    [0, -room],
  ]) {
    const h = land.height(x + dx, y + dy);
    if (land.solid(x + dx, y + dy) || h === null || Math.abs(h - z) > 0.25) return null;
  }
  return land.posts(x, y, room + 3).some((p) => Math.hypot(p.x - x, p.y - y) < p.r + room) ? null : z;
};
export const clear = (x: number, y: number, land: Ground, kerb: Kerbs, room = ROOM): number | null =>
  onRoad(x, y, kerb) ? null : free(x, y, land, room);
const REMOTE = 100;
interface Spot {
  x: number;
  y: number;
  off: number;
}
export const spotsOf = ({ ring }: Pick<Embassy, "ring">, kerb: Kerbs): Spot[] => {
  const spots: Spot[] = [];
  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1],
      b = ring[i],
      length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 3) continue;
    for (const t of [0.35, 0.65, 0.5])
      for (const gap of [2, 3, 4, 5]) {
        const x = a[0] + (b[0] - a[0]) * t,
          y = a[1] + (b[1] - a[1]) * t,
          k = kerb(x, y);
        if (k && k.off < gap + 3) continue;
        const nx = (b[1] - a[1]) / length,
          ny = (a[0] - b[0]) / length;
        for (const [ox, oy] of k
          ? [[k.nx, k.ny]]
          : [
              [nx, ny],
              [-nx, -ny],
            ]) {
          const spot = { x: x + ox * gap, y: y + oy * gap, off: k?.off ?? REMOTE };
          if (!onRoad(spot.x, spot.y, kerb)) spots.push(spot);
        }
      }
  }
  return spots.sort((a, b) => a.off - b.off);
};
export const firstClear = (spots: readonly Spot[], land: Ground): { x: number; y: number; z: number } | null => {
  for (const { x, y } of spots) {
    const z = free(x, y, land, ROOM);
    if (z !== null) return { x, y, z };
  }
  return null;
};

const posted = (
  row: { start: readonly number[]; stride: readonly number[]; count: number; setback: number },
  kerb: Kerbs,
) =>
  Array.from({ length: row.count }, (_, i) => {
    const x = row.start[0] + i * row.stride[0],
      y = row.start[1] + i * row.stride[1],
      k = kerb(x, y);
    if (!k) return null;
    const bx = x + k.nx * (k.off - row.setback),
      by = y + k.ny * (k.off - row.setback);
    return onRoad(bx, by, kerb) ? null : { id: i, x: bx, y: by };
  }).filter((p) => p !== null);
export const placed = (records: readonly Pick<Embassy, "ring">[], row: Parameters<typeof posted>[0], kerb: Kerbs) => ({
  spots: records.map((e) => spotsOf(e, kerb)),
  posts: posted(row, kerb),
});
export const guarded = (posts: ReturnType<typeof posted>, land: Ground) =>
  posts.flatMap((p) => {
    const z = free(p.x, p.y, land, 0.3);
    return z === null ? [] : [{ ...p, z }];
  });
