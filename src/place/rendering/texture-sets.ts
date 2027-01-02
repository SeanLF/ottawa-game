import { Fn, mx_fractal_noise_float, uv, vec2, vec3, vec4 } from "three/tsl";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import { empty, pack, packs } from "../../base/asset-loading/compressed-textures.ts";
import { smallPacked } from "../../base/asset-loading/ktx2-loader.ts";
import { oneDrawing } from "../../base/drawing/free-after-upload.ts";
import { spare, tablet } from "../../base/quality/settings.ts";
import told from "./scans/told.json" with { type: "json" };
import { smallOf } from "./small-textures.ts";
import { fits } from "./texture-size.ts";

export type Name = keyof typeof told.skins;
const files = import.meta.glob<string>("./scans/*.webp", { eager: true, query: "?url", import: "default" }),
  smallFiles = import.meta.glob<string>("./scans/small/*.ktx2", { eager: true, query: "?url", import: "default" }),
  small = new Set(Object.keys(smallFiles).map((key) => key.slice("./scans/small/".length, -".ktx2".length))),
  loader = new THREE.TextureLoader(),
  had = new Map<string, THREE.Texture>(),
  coming: Promise<unknown>[] = [],
  FINE = 8;
const shrink = (t: THREE.Texture): void => {
  const from = t.image as HTMLImageElement,
    size = fits(from.width, from.height, spare ? tablet.scanSize : Infinity);
  if (size === from.width) return;
  const to = Object.assign(document.createElement("canvas"), { width: size, height: size }),
    pen = to.getContext("2d");
  if (!pen) return;
  pen.imageSmoothingQuality = "high";
  pen.drawImage(from, 0, 0, size, size);
  t.image = to;
  oneDrawing(t as THREE.CanvasTexture<HTMLCanvasElement>);
};
export const fetched = (url: string, more: Partial<THREE.Texture>): THREE.Texture => {
  const look = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, ...more };
  if (packs()) {
    const small = empty(look);
    coming.push(pack(small, url, { flip: more.flipY !== false, most: tablet.scanSize }));
    return small;
  }
  let t = new THREE.Texture();
  coming.push(
    new Promise((ok, no) => {
      t = loader.load(
        url,
        (came) => {
          shrink(came);
          ok(came);
        },
        undefined,
        no,
      );
    }),
  );
  return Object.assign(t, look);
};
export const loaded = (): Promise<unknown> => Promise.all(coming);
const packedPicture = (url: string, colour: boolean): THREE.Texture => {
  const t = new THREE.CompressedTexture([], 512, 512);
  Object.assign(t, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: FINE,
    colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace,
  });
  coming.push(
    smallPacked(url).then((came) => {
      Object.assign(t, {
        image: came.image,
        mipmaps: came.mipmaps,
        format: came.format,
        type: came.type,
        minFilter: came.minFilter,
        magFilter: came.magFilter,
        generateMipmaps: false,
      });
      came.mipmaps = [];
      t.needsUpdate = true;
      t.onUpdate = () => {
        t.mipmaps = [];
        t.onUpdate = null;
      };
    }),
  );
  return t;
};
export const picture = (name: string, colour: boolean): THREE.Texture => {
  const at = smallOf(name, spare, small),
    was =
      had.get(name) ??
      (at.endsWith(".ktx2")
        ? packedPicture(smallFiles[at], colour)
        : fetched(files[at], {
            anisotropy: FINE,
            colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace,
          }));
  had.set(name, was);
  return was;
};
export interface Scan {
  c: THREE.Texture;
  n: THREE.Texture;
  s: THREE.Texture;
  mean: readonly number[];
}
export const scan = (name: Name): Scan => ({
  c: picture(`${name}-c`, true),
  n: picture(`${name}-n`, false),
  s: picture(`${name}-s`, false),
  mean: told.skins[name],
});

const NOISE = 512,
  SPAN = 8;
export const blotches = (renderer: THREE.WebGPURenderer): THREE.Texture => {
  const target = new THREE.RenderTarget(NOISE, NOISE, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.MirroredRepeatWrapping,
      wrapT: THREE.MirroredRepeatWrapping,
    }),
    m = new THREE.NodeMaterial(),
    quad = new THREE.QuadMesh(m);
  const layer = (k: number, octaves: number, stretch: Node<"vec2">) =>
    mx_fractal_noise_float(vec3(uv().mul(SPAN).mul(stretch), k * 17.3), octaves, 2, 0.55, 0.5).add(0.5);
  m.outputNode = vec4(
    layer(1, 5, vec2(1, 1)),
    layer(2, 3, vec2(1, 1)),
    layer(3, 4, vec2(5, 0.35)),
    layer(4, 6, vec2(2, 2)),
  );
  renderer.setRenderTarget(target);
  quad.render(renderer);
  renderer.setRenderTarget(null);
  target.texture.anisotropy = FINE;
  return target.texture;
};
export const evenly = Fn(([rgb]: [Node<"vec3">]) => rgb.dot(vec3(0.2126, 0.7152, 0.0722)));
