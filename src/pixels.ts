import { WorkerPool } from "three/addons/utils/WorkerPool.js";

export interface Pixels { data: Uint8Array<ArrayBuffer>; width: number; height: number }
export interface Asked { blob: Blob; size: number; flip: boolean; red: boolean }
const pool = new WorkerPool(3), REST = 8000;
let busy = 0, rest: ReturnType<typeof setTimeout> | undefined;
pool.setWorkerCreator(() => new Worker(new URL("./pixels.worker.ts", import.meta.url), { type: "module" }));
addEventListener("pagehide", () => pool.dispose());
export const blobOf = async (src: string): Promise<Blob> => {
  const r = await fetch(src);
  if (!r.ok) throw new Error(`${src.slice(0, 80)} ${r.status}`);
  return r.blob();
};
/** Reads an opaque picture away from the main thread, where decoding and reading back cost a third of the first seconds. Colours under transparent pixels are lost. The workers go when nothing came for a while. */
export const pixels = async (src: string | Blob, { size = 0, flip = false, red = false } = {}): Promise<Pixels> => {
  const blob = typeof src === "string" ? await blobOf(src) : src;
  clearTimeout(rest);
  busy += 1;
  const { data } = await pool.postMessage({ blob, size, flip, red } satisfies Asked) as MessageEvent<Pixels | string>;
  busy -= 1;
  if (!busy) rest = setTimeout(() => pool.dispose(), REST);
  if (typeof data === "string") throw new Error(data);
  return data;
};
