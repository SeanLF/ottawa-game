import * as THREE from "three";
import { upload } from "../core";

export interface Page { file: string; top?: number; mask?: string }
export interface Wanted { size: number; tall?: number; pages: Page[]; edges?: boolean }
const read = (what: Wanted) => new Promise<Uint8Array<ArrayBuffer>>((done, fail) => {
  const worker = new Worker(new URL("./sheets.worker.ts", import.meta.url), { type: "module" });
  worker.addEventListener("message", ({ data }: MessageEvent<Uint8Array<ArrayBuffer> | string>) => { worker.terminate(); if (typeof data === "string") fail(new Error(data)); else done(data); });
  worker.addEventListener("error", (e) => { worker.terminate(); fail(new Error(e.message)); });
  worker.postMessage(what);
});
export const sheets = async (what: Wanted, look: Partial<THREE.DataArrayTexture>) => {
  const t = Object.assign(new THREE.DataArrayTexture(await read(what), what.size, what.tall ?? what.size, what.pages.length), { format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, ...look });
  for (const k of what.pages.keys()) await upload(t, k);
  (t.image as { data: unknown }).data = null;
  return t;
};
const loader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none" });
export const picture = async (file: string, colour: boolean) => {
  const bitmap = await loader.loadAsync(file), t = Object.assign(new THREE.Texture(bitmap), { colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8, flipY: false });
  await upload(t);
  bitmap.close();
  return t;
};
