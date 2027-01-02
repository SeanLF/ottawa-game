import { wrap } from "./angle-wrap.ts";

export { json } from "./fetch.ts";
export { heard } from "./hearing.ts";
export { wrap };

import * as THREE from "three";
import { windows } from "../../life/crashes/damage-rules.ts";
import { uNear } from "../drawing/nearby.ts";
import { type Pixels, pixels } from "../drawing/pixels.ts";
import { spare, tablet } from "../quality/settings.ts";
import { dice } from "./hash-noise.ts";
import { holder } from "./placeholder-texture.ts";
import { uRoads, uRoadsAt } from "./road-texture-uniforms.ts";
import {
  uFront,
  uGarden,
  uIce,
  uLit,
  uNeon,
  uNeonEnds,
  uNeonFull,
  uNight,
  uOld,
  uSeason,
  uShut,
  uWave,
  uWet,
} from "./shared-uniforms.ts";

export const lots = dice;

export const ask = new URLSearchParams(location.search);
export { spare as lean };
export const CELL = 128,
  HALF = 64,
  FORGET = 1150;
export const floats = (s: string) => new Float32Array(Uint8Array.fromBase64(s).buffer);
export interface Me {
  x: number;
  y: number;
  look: number;
  tilt: number;
  lift: number;
  dream: number;
  indoors: number | null;
}
const memo: Me | null = JSON.parse(sessionStorage.getItem("me") ?? "null");
export const fresh = !memo && !ask.has("x");
export const me: Me = memo ?? { x: -152, y: 333, look: 2.36, tilt: 0.12, lift: 0, dream: 0, indoors: null };
for (const k of ["x", "y", "look", "tilt", "lift", "dream", "indoors"] as const)
  if (ask.has(k)) me[k] = Number(ask.get(k));
export const still = ask.has("still");
export const sunWay = new THREE.Vector3(0.52, 0.62, 0.58).normalize();
uWave.value.set(me.x, me.y, me.dream ? 1e5 : 0, 1);
export const uni = {
  uNeon,
  uNeonEnds,
  uNeonFull,
  uOld,
  uSeason,
  uGarden,
  uNight,
  uWet,
  uIce,
  uShut,
  uLit,
  uRoads,
  uRoadsAt,
  uT: { value: 0 },
  uFloor: { value: 0 },
  uFront,
  uWave,
  uMe: { value: new THREE.Vector3() },
  uClear: { value: new THREE.Vector4(0, 0, 0, 0) },
  uNear,
  uStyles: { value: 1 },
  uTimber: { value: new Float32Array(32) },
  uDoors: { value: Array.from({ length: 8 }, () => new THREE.Vector4(1e6, 1e6, 0, 0)) },
  uBroken: { value: 0 },
  uHoles: { value: Array.from({ length: windows.most * 3 }, () => new THREE.Vector4()) },
};
const names = new Map<number, string>();
export const name = (i: number, j: number): string => {
  const k = (i + 32768) * 65536 + j + 32768,
    had = names.get(k);
  if (had !== undefined) return had;
  const made = `${i},${j}`;
  names.set(k, made);
  return made;
};
export const blank = holder(60, 60, 60, 255);
blank.needsUpdate = true;
const queue: [t: THREE.Texture, layers: number[], ok: () => void][] = [];
const standing: ((renderer: THREE.WebGLRenderer) => void)[] = [];
let chip: THREE.WebGLRenderer | null = null,
  moved = 0;
export const sentAt = () => moved;
export const lifts = (renderer: THREE.WebGLRenderer) => {
  chip = renderer;
  for (const tell of standing) tell(renderer);
  standing.length = 0;
};
export const onChip = () => chip;
export const chipped = (): Promise<THREE.WebGLRenderer> =>
  chip
    ? Promise.resolve(chip)
    : new Promise((ok) => {
        standing.push(ok);
      });
export const drain = (most: number, room: number, ms = Infinity): boolean => {
  const from = performance.now();
  for (let k = 0, sent = 0; k < most && sent < room && performance.now() - from < ms; k += 1) {
    const next = queue.shift();
    if (!next) return false;
    const [t, layers, ok] = next,
      { width, height, depth = 1 } = t.image as { width: number; height: number; depth?: number },
      small = (t as THREE.CompressedTexture).isCompressedTexture;
    if (!width) {
      ok();
      continue;
    }
    for (const layer of layers) (t as THREE.DataArrayTexture).addLayerUpdate(layer);
    t.needsUpdate = true;
    chip?.initTexture(t);
    sent += width * height * (small ? depth : 4 * Math.max(1, layers.length));
    moved = performance.now();
    ok();
  }
  return queue.length > 0;
};
export const upload = (t: THREE.Texture, layers: number[] = [], first = false) =>
  new Promise<void>((ok) => {
    if (first) queue.unshift([t, layers, ok]);
    else queue.push([t, layers, ok]);
  });
export const opaque = async (
  src: string | Blob,
  colour: boolean,
  { size = 0, flip = true, red = false } = {},
): Promise<THREE.DataTexture & { image: Pixels }> => {
  const { data, width, height } = await pixels(src, { size, flip, red }),
    t = new THREE.DataTexture(data, width, height, red ? THREE.RedFormat : THREE.RGBAFormat);
  Object.assign(t, {
    colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace,
    anisotropy: colour ? (spare ? tablet.anisotropy : 8) : 1,
    magFilter: THREE.LinearFilter,
    minFilter: colour ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
    generateMipmaps: colour,
    needsUpdate: true,
  });
  t.onUpdate = () => {
    (t.image as { data: unknown }).data = null;
    t.onUpdate = null;
  };
  if (colour && chip) await upload(t);
  return t as THREE.DataTexture & { image: Pixels };
};
export const image = async (
  src: string,
  colour: boolean,
  size = 0,
  flip = true,
): Promise<THREE.Texture<ImageBitmap>> => {
  const r = await fetch(src);
  if (!r.ok) throw new Error(`${src} ${r.status}`);
  const bitmap = await createImageBitmap(await r.blob(), {
      imageOrientation: flip ? "flipY" : "from-image",
      premultiplyAlpha: "none",
      ...(size && { resizeWidth: size, resizeHeight: size, resizeQuality: "medium" }),
    }),
    t = new THREE.Texture(bitmap);
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = colour ? (spare ? tablet.anisotropy : 8) : 1;
  t.flipY = false;
  if (!colour) {
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
  }
  t.needsUpdate = true;
  t.onUpdate = () => {
    bitmap.close();
    t.onUpdate = null;
  };
  if (colour && chip) await upload(t);
  return t;
};
export const stands = <T extends THREE.Object3D>(root: T, fixed = false): T => {
  const settle = (o: THREE.Object3D): void => {
    o.traverse((p) => {
      p.updateMatrix();
      p.matrixAutoUpdate = false;
      if (!("isMesh" in p)) p.addEventListener("childadded", ({ child }) => settle(child));
    });
    o.updateMatrixWorld(true);
    if (fixed)
      o.traverse((p) => {
        p.matrixWorldAutoUpdate = false;
      });
  };
  settle(root);
  const works = root.updateMatrixWorld;
  root.updateMatrixWorld = function (this: T) {
    if (this.matrixWorldNeedsUpdate) works.call(this, true);
  };
  return root;
};
export const mesh = (
  at: number[],
  index: number[] | null,
  extra: Record<string, [list: number[] | Float32Array, width: number]>,
  material: THREE.Material,
  depth: THREE.Material | null,
  shadow: boolean,
): THREE.Mesh => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  for (const [k, [list, n]] of Object.entries(extra)) g.setAttribute(k, new THREE.Float32BufferAttribute(list, n));
  if (index) g.setIndex(index);
  if (!extra.normal) g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  if (depth) m.customDepthMaterial = depth;
  m.castShadow = shadow;
  m.receiveShadow = true;
  g.computeBoundingSphere();
  if (g.boundingSphere) g.boundingSphere.radius += 60;
  return m;
};
