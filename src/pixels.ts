import { WorkerPool } from "three/addons/utils/WorkerPool.js";

export interface Pixels { data: Uint8Array<ArrayBuffer>; width: number; height: number }
export interface Asked { blob: Blob; size: number; flip: boolean; red: boolean }
const pool = new WorkerPool(3);
pool.setWorkerCreator(() => new Worker(new URL("./pixels.worker.ts", import.meta.url), { type: "module" }));
addEventListener("pagehide", () => pool.dispose());
/** Reads an opaque picture away from the main thread, where decoding and reading back cost a third of the first seconds. Colours under transparent pixels are lost. */
export const pixels = async (src: string, { size = 0, flip = false, red = false } = {}): Promise<Pixels> => {
  const r = await fetch(src);
  if (!r.ok) throw new Error(`${src.slice(0, 80)} ${r.status}`);
  const { data } = await pool.postMessage({ blob: await r.blob(), size, flip, red } satisfies Asked) as MessageEvent<Pixels | string>;
  if (typeof data === "string") throw new Error(data);
  return data;
};
