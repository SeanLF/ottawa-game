import * as THREE from "three";
import { z } from "zod";
import { oneDrawing } from "../drawing/free-after-upload.ts";
import type { Packing } from "../drawing/pixels.ts";
import type { Drawn } from "./fill.ts";
import raw from "./sheets.json" with { type: "json" };

export const able = { packs: false, reads: false, basis: false };
const images = z.record(z.string().startsWith("/").endsWith(".webp"), z.string().startsWith("/").endsWith(".ktx2")),
  sheets = z.strictObject({ basis: images, astc: images }).parse(raw);
export const sheetOf = (file: string): string | undefined =>
  (able.reads ? sheets.astc[file] : undefined) ?? (able.basis ? sheets.basis[file] : undefined);
export const packs = (): boolean => able.packs;
export const readsPacked = (): boolean => able.reads;
const holding = <T extends THREE.CompressedTexture>(look: Partial<THREE.Texture>, t: T): T =>
  Object.assign(t, { generateMipmaps: true }, look, { flipY: false });
export const empty = (look: Partial<THREE.Texture>): THREE.CompressedTexture =>
  holding(look, new THREE.CompressedTexture([], 4, 4));
export const emptyLayers = (
  look: Partial<THREE.Texture>,
  wide: number,
  high: number,
  many: number,
): THREE.CompressedArrayTexture =>
  holding(
    look,
    new THREE.CompressedArrayTexture([], wide, high, many, THREE.RGBAFormat as unknown as THREE.CompressedPixelFormat),
  );
export const pack = async (t: THREE.CompressedTexture, from: string | Drawn, how: Packing = {}): Promise<void> =>
  (await import("./fill.ts")).fill(t, from, how);
export const lighter = <T extends THREE.Texture>(t: T): T => {
  const image: unknown = t.image;
  if (packs() && (image instanceof HTMLCanvasElement || image instanceof ImageBitmap)) {
    const gone = new AbortController();
    t.addEventListener("dispose", () => gone.abort());
    Promise.all([import("./swap.ts"), createImageBitmap(image)])
      .then(([{ swap }, from]) => swap(t, from, gone.signal))
      .catch((e: unknown) => {
        console.warn("a picture stays unpacked", t.name, String(e));
      });
  }
  return t;
};
export const drawnOnce = (canvas: Drawn, look: Partial<THREE.Texture>): THREE.Texture => {
  if (!packs()) return Object.assign(oneDrawing(new THREE.CanvasTexture(canvas)), look);
  const t = empty(look);
  void pack(t, canvas);
  return t;
};
