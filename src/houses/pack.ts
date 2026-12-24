import type { Glass, Heap, Sink } from "./sink.ts";

type List = Float32Array | Uint16Array | Uint32Array | Int8Array;
/** One mesh as plain arrays, so that the worker can hand it over without a copy. */
export interface Packed { index: Uint16Array | Uint32Array; parts: { name: string; list: List; width: number; share: boolean }[] }
const short = (list: number[]) => Uint16Array.from(list, (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535)), signed = (list: number[]) => Int8Array.from(list, (v) => Math.round(v * 127));
const one = (h: Heap | Glass, home: readonly number[]): Packed => {
  const n = h.at.length / 3, homes = new Float32Array(n * 3);
  for (let k = 0; k < n; k += 1) homes.set(home, k * 3);
  const own = "tone" in h ? [{ name: "color", list: short(h.tone), width: 4, share: true }, { name: "_wall", list: Float32Array.from(h.wall), width: 4, share: false }] : [{ name: "room", list: Float32Array.from(h.room), width: 4, share: false }];
  return { index: n > 65535 ? Uint32Array.from(h.index) : Uint16Array.from(h.index), parts: [{ name: "position", list: Float32Array.from(h.at), width: 3, share: false }, { name: "normal", list: signed(h.up), width: 3, share: true }, { name: "home", list: homes, width: 3, share: false }, ...own] };
};
export const pack = ({ solid, glass }: Sink, home: readonly number[]): { solid: Packed; glass: Packed } => ({ solid: one(solid, home), glass: one(glass, home) });
export const buffers = (p: Packed): ArrayBuffer[] => [p.index, ...p.parts.map((q) => q.list)].map((a) => a.buffer as ArrayBuffer);
