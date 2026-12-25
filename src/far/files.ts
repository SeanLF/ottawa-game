import * as THREE from "three";

export interface Index { ground: [half: number, n: number][]; photo: [half: number, name: string][]; canopy: [half: number, name: string]; }
export interface Chart { half: number; map: THREE.Texture }
export interface Files { heights: Chart[]; photos: Chart[]; canopy: Chart; }
const HOME = "/models/far/";

const read = async (name: string): Promise<Response> => {
  const r = await fetch(HOME + name);
  if (!r.ok) throw new Error(`${name} ${r.status}`);
  return r;
};
const unzip = async (name: string): Promise<ArrayBuffer> => new Response(((await read(name)).body as ReadableStream).pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
const heightsOf = (raw: ArrayBuffer, grids: Index["ground"]): Chart[] => {
  const all = new Int16Array(raw);
  let at = 0;
  return grids.slice(0, 1).map(([half, n]) => {
    const out = new Uint16Array(n * n);
    for (let y = 0; y < n; y += 1) { let sum = 0; for (let x = 0; x < n; x += 1) { sum += all[at]; at += 1; out[y * n + x] = THREE.DataUtils.toHalfFloat(sum / 20 + 20); } }
    const map = new THREE.DataTexture(out, n, n, THREE.RedFormat, THREE.HalfFloatType);
    map.minFilter = map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    return { half, map };
  });
};
const picture = async (name: string, plain = false): Promise<THREE.Texture> => {
  const bitmap = await createImageBitmap(new Blob([await (await read(`${name}.webp`)).arrayBuffer()], { type: "image/webp" }), { premultiplyAlpha: "none", colorSpaceConversion: plain ? "none" : "default" }), map = new THREE.Texture(bitmap);
  if (plain) map.format = THREE.RedFormat; else map.colorSpace = THREE.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 8;
  map.needsUpdate = true;
  map.onUpdate = () => { bitmap.close(); map.onUpdate = null; };
  return map;
};
export const files = async (): Promise<Files> => {
  const index: Index = await (await read("index-6.json")).json();
  const [ground, canopy, ...maps] = await Promise.all([unzip("ground-5.bin"), picture(index.canopy[1], true), ...index.photo.map(([, name]) => picture(name))] as const);
  return { heights: heightsOf(ground, index.ground), canopy: { half: index.canopy[0], map: canopy }, photos: index.photo.map(([half], k) => ({ half, map: maps[k] as THREE.Texture })) };
};
