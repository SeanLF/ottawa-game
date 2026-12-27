import { WorkerPool } from "three/addons/utils/WorkerPool.js";
import { spare, tablet } from "../detail/settings";
import type { Level } from "../packed/astc";

export interface Pixels {
  data: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
}
export interface Asked {
  blob: Blob;
  size: number;
  flip: boolean;
  red: boolean;
  packed: boolean;
}
const REST = spare ? tablet.workerRestMs : 8000;
/** The pool never hears of a worker that did not load, and the block would wait for its picture for ever. */
const line = (workers: number) => {
  const pool = new WorkerPool(workers);
  let busy = 0,
    broken = false,
    rest: ReturnType<typeof setTimeout> | undefined;
  pool.setWorkerCreator(() => {
    const w = new Worker(new URL("./pixels.worker.ts", import.meta.url), { type: "module" });
    w.addEventListener("error", () => {
      broken = true;
      w.dispatchEvent(new MessageEvent("message", { data: "the picture worker did not load" }));
    });
    return w;
  });
  addEventListener("pagehide", () => pool.dispose());
  /** The workers go when nothing came for a while. */
  return async (asked: Asked): Promise<unknown> => {
    clearTimeout(rest);
    busy += 1;
    const { data } = (await pool.postMessage(asked)) as MessageEvent<unknown>;
    busy -= 1;
    if (!busy && broken) {
      pool.dispose();
      broken = false;
    } else if (!busy) rest = setTimeout(() => pool.dispose(), REST);
    return data;
  };
};
/** On a phone the air photos, which take long to pack, have a line of their own: the small pictures that a block cannot stand without waited 3 s behind them. */
const read = line(spare ? 2 : 3),
  pack = spare ? line(tablet.workers) : read;
export const blobOf = async (src: string): Promise<Blob> => {
  const r = await fetch(src);
  if (!r.ok) throw new Error(`${src.slice(0, 80)} ${r.status}`);
  return r.blob();
};
const ask = async <T extends object>(src: string | Blob, how: Omit<Asked, "blob">): Promise<T> => {
  const blob = typeof src === "string" ? await blobOf(src) : src,
    data = (await (how.packed ? pack : read)({ blob, ...how })) as T | string;
  if (typeof data === "string") throw new Error(data);
  return data;
};
/** Reads an opaque picture away from the main thread, where decoding and reading back cost a third of the first seconds. Colours under transparent pixels are lost. */
export const pixels = (src: string | Blob, { size = 0, flip = false, red = false } = {}): Promise<Pixels> =>
  ask<Pixels>(src, { size, flip, red, packed: false });
/** The same picture packed as ASTC, with all its smaller sizes. */
export const packedLevels = (src: string | Blob, { size = 0, flip = false } = {}): Promise<Level[]> =>
  ask<Level[]>(src, { size, flip, red: false, packed: true });
