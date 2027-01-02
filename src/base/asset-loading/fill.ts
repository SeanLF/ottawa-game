import * as THREE from "three";
import { chipped } from "../core/runtime-globals.ts";
import { free } from "../drawing/free-after-upload.ts";
import { type Packing, packedLevels } from "../drawing/pixels.ts";

export type Drawn = HTMLCanvasElement | OffscreenCanvas;
export const fill = async (t: THREE.CompressedTexture, from: string | Drawn, how: Packing = {}): Promise<void> => {
  await chipped();
  const mips = t.generateMipmaps,
    colour = t.colorSpace === THREE.SRGBColorSpace,
    src = typeof from === "string" ? from : await createImageBitmap(from);
  if (typeof from !== "string") from.width = from.height = 0;
  const levels = await packedLevels(src, { flip: true, ...how, mips, colour }),
    { width, height } = levels[0],
    { depth } = t.image as { depth?: number };
  t.generateMipmaps = false;
  t.image = Object.assign({ width, height }, depth !== undefined && { depth });
  t.mipmaps = levels;
  t.format = THREE.RGBA_ASTC_4x4_Format;
  t.needsUpdate = true;
  t.onUpdate = () => {
    levels.forEach(({ data }) => free(data));
    t.mipmaps = [];
    t.onUpdate = null;
  };
};
