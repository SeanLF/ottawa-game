import type { Glass, Heap, Sink } from "./sink.ts";

type List = Float32Array | Uint16Array | Uint32Array | Int8Array;
/** One mesh as plain arrays, so that the worker can hand it over without a copy. */
export interface Packed {
  index: Uint16Array | Uint32Array;
  parts: { name: string; list: List; width: number; share: boolean }[];
}
export interface Built {
  sink: Sink /** Its middle and its base. */;
  home: readonly [number, number, number];
}
const fill = <T extends List>(
  to: T,
  lists: readonly (readonly number[])[],
  by: (v: number) => number = (v) => v,
): T => {
  let o = 0;
  for (const l of lists) for (let k = 0; k < l.length; k += 1) to[o++] = by(l[k]);
  return to;
};
const size = (lists: readonly (readonly number[])[]) => lists.reduce((n, l) => n + l.length, 0),
  full = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 65535),
  signed = (v: number) => Math.round(v * 127);
const one = (heaps: readonly (Heap | Glass)[], homes: readonly Built["home"][]): Packed | null => {
  const at = heaps.map((h) => h.at),
    n = size(at) / 3,
    home = new Float32Array(n * 3),
    index =
      n > 65535 ? new Uint32Array(size(heaps.map((h) => h.index))) : new Uint16Array(size(heaps.map((h) => h.index)));
  if (!index.length) return null;
  let v = 0,
    i = 0;
  heaps.forEach((h, k) => {
    for (const q of h.index) index[i++] = q + v;
    for (let m = h.at.length / 3; m > 0; m -= 1) home.set(homes[k], v++ * 3);
  });
  const parts: Packed["parts"] = [
    { name: "position", list: fill(new Float32Array(n * 3), at), width: 3, share: false },
    {
      name: "normal",
      list: fill(
        new Int8Array(n * 3),
        heaps.map((h) => h.up),
        signed,
      ),
      width: 3,
      share: true,
    },
    { name: "home", list: home, width: 3, share: false },
  ];
  const solid = heaps.filter((h): h is Heap => "tone" in h),
    glass = heaps.filter((h): h is Glass => "room" in h);
  if (solid.length)
    parts.push(
      {
        name: "color",
        list: fill(
          new Uint16Array(n * 4),
          solid.map((h) => h.tone),
          full,
        ),
        width: 4,
        share: true,
      },
      {
        name: "_wall",
        list: fill(
          new Float32Array(n * 4),
          solid.map((h) => h.wall),
        ),
        width: 4,
        share: false,
      },
    );
  else
    parts.push({
      name: "room",
      list: fill(
        new Float32Array(n * 4),
        glass.map((h) => h.room),
      ),
      width: 4,
      share: false,
    });
  return { index, parts };
};
export interface Pack {
  solid: Packed | null;
  glass: Packed | null /** Every window of it, SIZE numbers each, for whoever breaks one: the graphics card has the glass, nobody else. */;
  panes: Float32Array;
}
export const SIZE = 7;
/** The windows in a heap of glass, each a fan round its first corner: its middle (east, north, up), the way along the wall as one sees it from the street, and half of its width and height. */
export const glazing = ({ at, up, index }: Pick<Glass, "at" | "up" | "index">): number[] => {
  const out: number[] = [];
  for (let k = 0; k < index.length; ) {
    const first = index[k],
      a = first * 3,
      from = k,
      long = Math.hypot(up[a], up[a + 2]);
    while (k < index.length && index[k] === first) k += 3;
    if (long < 0.5) continue;
    const ax = up[a + 2] / long,
      az = -up[a] / long;
    let l = 0,
      r = 0,
      low = 0,
      high = 0;
    for (let q = from; q < k; q += 1) {
      const v = index[q] * 3,
        u = (at[v] - at[a]) * ax + (at[v + 2] - at[a + 2]) * az,
        h = at[v + 1] - at[a + 1];
      l = Math.min(l, u);
      r = Math.max(r, u);
      low = Math.min(low, h);
      high = Math.max(high, h);
    }
    out.push(
      at[a] + (ax * (l + r)) / 2,
      -(at[a + 2] + (az * (l + r)) / 2),
      at[a + 1] + (low + high) / 2,
      ax,
      -az,
      (r - l) / 2,
      (high - low) / 2,
    );
  }
  return out;
};
const MOST = 60000;
/** Neighbouring houses as few meshes, none much above MOST corners, so that no single frame has to send a whole street. */
export const packs = (built: readonly Built[]): Pack[] => {
  const heaps: Built[][] = [[]];
  let sum = 0;
  for (const b of built) {
    const n = b.sink.solid.at.length / 3;
    if (sum && sum + n > MOST) {
      heaps.push([]);
      sum = 0;
    }
    heaps[heaps.length - 1].push(b);
    sum += n;
  }
  return heaps
    .filter((l) => l.length)
    .map((l) => ({
      solid: one(
        l.map((b) => b.sink.solid),
        l.map((b) => b.home),
      ),
      glass: one(
        l.map((b) => b.sink.glass),
        l.map((b) => b.home),
      ),
      panes: new Float32Array(l.flatMap((b) => glazing(b.sink.glass))),
    }));
};
export const buffers = (all: readonly Pack[]): ArrayBuffer[] =>
  all
    .flatMap(({ solid, glass, panes }) => [
      panes,
      ...[solid, glass].flatMap((p) => (p ? [p.index, ...p.parts.map((q) => q.list)] : [])),
    ])
    .map((a) => a.buffer as ArrayBuffer);
