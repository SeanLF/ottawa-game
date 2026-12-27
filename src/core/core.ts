import { uFront } from "../draw/wave.glsl.js";
import * as THREE from "three";
import { spare, tablet } from "../detail/settings";
import { type Pixels, pixels } from "../draw/pixels";
import { windows } from "../crash/rule.ts";
import { era, shared } from "../buildings/facade.glsl.js";
import { nearby, uNear } from "../draw/nearby";
import { install, uGarden, uLit, uNight, uSeason, uShut, uWet } from "../winter/season";
import { install as neon, neons } from "../neon/shader";
import { install as old, uOld } from "../old/shader";
import { install as colours } from "../look/colours";
import { uRoads, uRoadsAt } from "../winter/slush";

install();
colours();
neon();
old();

export const ask = new URLSearchParams(location.search);
/** A tablet or a phone gets a smaller city around him: fewer blocks, fewer people, softer shadows. `?lean` shows it anywhere, `?whole` everything on a tablet. An iPad calls itself a Mac, and with a keyboard it hovers too; a Mac has no touch points. */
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
export const uni = {
  ...neons,
  uOld,
  uSeason,
  uGarden,
  uNight,
  uWet,
  uShut,
  uLit,
  uRoads,
  uRoadsAt,
  uT: { value: 0 },
  uFloor: { value: 0 },
  uFront,
  uWave: { value: new THREE.Vector4(me.x, me.y, me.dream ? 1e5 : 0, 1) },
  uMe: { value: new THREE.Vector3() },
  uClear: { value: new THREE.Vector4(0, 0, 0, 0) },
  uNear,
  uStyles: { value: 1 },
  uTimber: { value: new Float32Array(32) },
  uDoors: { value: Array.from({ length: 8 }, () => new THREE.Vector4(1e6, 1e6, 0, 0)) },
  /** The broken windows near him, see src/crash/panes.glsl.ts. */ uBroken: { value: 0 },
  uHoles: { value: Array.from({ length: windows.most * 3 }, () => new THREE.Vector4()) },
};
export const patch = <M extends THREE.Material>(
  material: M,
  key: string,
  vertexHead: string,
  vertexBody: string,
  fragmentHead: string,
  edits: Record<string, string>,
  more: Record<string, THREE.IUniform> = {},
): M => {
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, more);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${shared}\n${era}\n${nearby}\n${vertexHead}`)
      .replace("#include <begin_vertex>", `vec3 transformed = position;\n${vertexBody}`);
    s.fragmentShader = s.fragmentShader.replace(
      "#include <common>",
      `#include <common>\n${shared}\n${era}\n${nearby}\n${fragmentHead}`,
    );
    for (const [a, b] of Object.entries(edits))
      s.fragmentShader = s.fragmentShader.replace(`#include <${a}>`, `#include <${a}>\n${b}`);
  };
  return material;
};
export const rise = `
attribute vec4 how; attribute vec4 who; attribute vec2 mid; attribute vec2 foot; varying vec2 vFoot;
varying vec4 vHow; varying vec4 vWho; varying float vDream;
float grown(float born) { return risen(mid, born, 0.0, 1.1); }`;
export const lift = `
vDream = dreamAt(mid); vec4 who1 = who; float later1 = step(7.5, who.y); who1.y -= 8.0 * later1; vHow = how; vWho = who1; vFoot = foot; float read1 = step(3.5, who1.y), sink = vDream * step(who1.y - 4.0 * read1, 0.5);
float hh = max(how.w, 0.0); hh = mix(hh, low(hh), sink) * grown(who.z); if (who1.y > 1.5) hh = mix(max(how.w, 0.0) * grown(who.z), hh, read1) * vDream; transformed.y = position.y + hh + min(how.w, 0.0);
vHow.w = hh + min(how.w, 0.0); vHow.z = mix(how.z, low(how.z), clamp(sink, 0.0, 1.0)); if ((who1.y > 1.5 && vDream < 0.02) || (later1 > 0.5 && oldAt(mid) > 0.5)) transformed = vec3(0.0, -900.0, 0.0);`;
export const lots = (s: number) => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
const names = new Map<number, string>();
/** The key of a block. Asked thousands of times a frame, so each is made once. */
export const name = (i: number, j: number): string => {
  const k = (i + 32768) * 65536 + j + 32768,
    had = names.get(k);
  if (had !== undefined) return had;
  const made = `${i},${j}`;
  names.set(k, made);
  return made;
};
export const blank = new THREE.DataTexture(new Uint8Array([60, 60, 60, 255]), 1, 1);
blank.needsUpdate = true;
const queue: [t: THREE.Texture, layers: number[], ok: () => void][] = [];
let chip: THREE.WebGLRenderer | null = null,
  moved = 0;
export const sentAt = () => moved;
export const lifts = (renderer: THREE.WebGLRenderer) => {
    chip = renderer;
  },
  onChip = () => chip;
/** Sends waiting pictures until so many bytes or milliseconds are spent, and says whether some are left. */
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
/** For a thing that never moves: its place and those of its parts are worked out once, when they come, and not in every frame again. Whoever moves it all the same calls `updateMatrix` himself. */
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
  }; // the scene counts as moved in every picture and would work all of it out again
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
