import { z } from "zod";
import type { Kerb } from "../road/roads.ts";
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
export const clear = (
  x: number,
  y: number,
  land: Ground,
  kerb: (x: number, y: number) => Kerb | null,
  room = 0.7,
): number | null => {
  const k = kerb(x, y),
    z = land.height(x, y);
  if ((k && k.off < 3) || z === null || land.wet(x, y) !== null || land.track(x, y, room)) return null;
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
const place = (
  e: Embassy,
  entrance: readonly [number, number],
  land: Ground,
  kerb: (x: number, y: number) => Kerb | null,
) => {
  const [x, y] = entrance,
    z = clear(x, y, land, kerb);
  return z === null ? null : { x, y, z, country: e.country };
};
const REMOTE = 100;
export const frontage = (e: Embassy, land: Ground, kerb: (x: number, y: number) => Kerb | null) => {
  const candidates: { x: number; y: number; z: number; country: string; off: number }[] = [];
  for (let i = 1; i < e.ring.length; i++) {
    const a = e.ring[i - 1],
      b = e.ring[i],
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
          const p = place(e, [x + ox * gap, y + oy * gap], land, kerb);
          if (p) candidates.push({ ...p, off: k?.off ?? REMOTE });
        }
      }
  }
  return candidates.sort((a, b) => a.off - b.off)[0] ?? null;
};

export const guarded = (
  row: { start: readonly number[]; stride: readonly number[]; count: number; setback: number },
  land: Ground,
  kerb: (x: number, y: number) => Kerb | null,
) =>
  Array.from({ length: row.count }, (_, i) => {
    const x = row.start[0] + i * row.stride[0],
      y = row.start[1] + i * row.stride[1],
      k = kerb(x, y);
    if (!k) return null;
    const bx = x + k.nx * (k.off - row.setback),
      by = y + k.ny * (k.off - row.setback),
      z = clear(bx, by, land, kerb, 0.3);
    return z === null ? null : { id: i, x: bx, y: by, z };
  }).filter((p) => p !== null);
