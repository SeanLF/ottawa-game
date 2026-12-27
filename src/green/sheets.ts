import * as THREE from "three";
import { upload } from "../core/core";
import { lean, spare, tablet } from "../detail/settings";

export interface Page {
  file: string;
  top?: number;
  mask?: string;
}
export interface Wanted {
  size: number;
  tall?: number;
  pages: Page[];
  edges?: boolean;
}
let line: Promise<unknown> = Promise.resolve();
const run = (what: Wanted) =>
  new Promise<Uint8Array<ArrayBuffer>>((done, fail) => {
    const worker = new Worker(new URL("./sheets.worker.ts", import.meta.url), { type: "module" });
    worker.addEventListener("message", ({ data }: MessageEvent<Uint8Array<ArrayBuffer> | string>) => {
      worker.terminate();
      if (typeof data === "string") fail(new Error(data));
      else done(data);
    });
    worker.addEventListener("error", (e) => {
      worker.terminate();
      fail(new Error(e.message));
    });
    worker.postMessage(what);
  });
const read = (what: Wanted): Promise<Uint8Array<ArrayBuffer>> => {
  if (!lean) return run(what);
  const next = line.then(
    () => run(what),
    () => run(what),
  );
  line = next;
  return next;
};
const LOAD = 8e6;
export const sheets = async (what: Wanted, look: Partial<THREE.DataArrayTexture>) => {
  const t = Object.assign(
    new THREE.DataArrayTexture(await read(what), what.size, what.tall ?? what.size, what.pages.length),
    {
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: true,
      anisotropy: spare ? tablet.anisotropy : 4,
      ...look,
    },
  );
  const at = Math.max(1, Math.round(LOAD / (t.image.width * t.image.height * 4))),
    all = [...what.pages.keys()];
  await Promise.all(all.filter((k) => k % at === 0).map((k) => upload(t, all.slice(k, k + at))));
  (t.image as { data: unknown }).data = null;
  return t;
};
const loader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none" });
export const picture = async (file: string, colour: boolean) => {
  const bitmap = await loader.loadAsync(file),
    t = Object.assign(new THREE.Texture(bitmap), {
      colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: spare ? tablet.anisotropy : 8,
      flipY: false,
    });
  await upload(t);
  bitmap.close();
  return t;
};
