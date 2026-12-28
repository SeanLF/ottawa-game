import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { Fn, mx_fractal_noise_float, uv, vec2, vec3, vec4 } from "three/tsl";
import told from "./scans/told.json" with { type: "json" };

export type Name = keyof typeof told.skins;
const files = import.meta.glob<string>("./scans/*.webp", { eager: true, query: "?url", import: "default" }),
  loader = new THREE.TextureLoader(),
  had = new Map<string, THREE.Texture>(),
  coming: Promise<unknown>[] = [],
  FINE = 8;
export const fetched = (url: string, more: Partial<THREE.Texture>): THREE.Texture => {
  let t = new THREE.Texture();
  coming.push(
    new Promise((ok, no) => {
      t = loader.load(url, ok, undefined, no);
    }),
  );
  return Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, ...more });
};
export const loaded = (): Promise<unknown> => Promise.all(coming);
export const afresh = <M extends THREE.Material>(material: M): M => {
  void loaded().then(() => {
    material.needsUpdate = true;
  });
  return material;
};
export const picture = (name: string, colour: boolean): THREE.Texture => {
  const was =
    had.get(name) ??
    fetched(files[`./scans/${name}.webp`], {
      anisotropy: FINE,
      colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace,
    });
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
