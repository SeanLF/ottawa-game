import * as THREE from "three";
import { free } from "../drawing/free-after-upload.ts";
import { packedLevels } from "../drawing/pixels.ts";
import type { Level } from "./astc.ts";

export const put = (t: THREE.Texture, levels: Level[]): void => {
  const was: unknown = t.image,
    [{ width, height }] = levels;
  t.dispose();
  t.source = new THREE.TextureSource({ width, height });
  Object.assign(t, {
    isCompressedTexture: true,
    flipY: false,
    generateMipmaps: false,
    format: THREE.RGBA_ASTC_4x4_Format,
    mipmaps: levels,
    needsUpdate: true,
  });
  t.onUpdate = () => {
    levels.forEach(({ data }) => free(data));
    t.mipmaps = [];
    t.onUpdate = null;
  };
  if (was instanceof Object && "getContext" in was) Object.assign(was, { width: 0, height: 0 });
};
export const swap = async (t: THREE.Texture, from: ImageBitmap, wanted: AbortSignal): Promise<void> => {
  if (wanted.aborted) {
    from.close();
    return;
  }
  const levels = await packedLevels(from, { flip: t.flipY, mips: true, colour: t.colorSpace === THREE.SRGBColorSpace });
  from.close();
  if (!wanted.aborted) put(t, levels);
};
