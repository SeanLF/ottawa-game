import type { Level } from "../asset-loading/astc.ts";
import { spare, tablet, workerRest } from "../quality/settings.ts";
import { resting } from "./idle-worker-pool.ts";

export interface Pixels {
  data: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
}
export interface Packing {
  size?: number;
  flip?: boolean;
  most?: number;
  tall?: number;
  mips?: boolean;
  colour?: boolean;
}
export interface Asked extends Packing {
  blob: Blob | ImageBitmap;
  size: number;
  flip: boolean;
  red: boolean;
  packed: boolean;
}
const line = (workers: number) =>
  resting(
    workers,
    () => new Worker(new URL("./pixels.worker.ts", import.meta.url), { type: "module" }),
    workerRest,
    () => "the picture worker did not load",
  );
const read = line(spare ? 2 : 3),
  pack = spare ? line(tablet.workers) : read;
export const blobOf = async (src: string): Promise<Blob> => {
  const r = await fetch(src);
  if (!r.ok) throw new Error(`${src.slice(0, 80)} ${r.status}`);
  return r.blob();
};
const ask = async <T extends object>(src: string | Blob | ImageBitmap, how: Omit<Asked, "blob">): Promise<T> => {
  const blob = typeof src === "string" ? await blobOf(src) : src,
    data = await (how.packed ? pack : read)<T | string>({ blob, ...how });
  if (data === null) throw new Error("the picture worker was ended");
  if (typeof data === "string") throw new Error(data);
  return data;
};
export const pixels = (src: string | Blob, { size = 0, flip = false, red = false } = {}): Promise<Pixels> =>
  ask<Pixels>(src, { size, flip, red, packed: false });
export const packedLevels = (
  src: string | Blob | ImageBitmap,
  { size = 0, flip = false, ...how }: Packing = {},
): Promise<Level[]> => ask<Level[]>(src, { ...how, size, flip, red: false, packed: true });
