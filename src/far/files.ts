import * as THREE from "three";

export type Sector = [x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, start: number, count: number, over: number[]];
interface Index { ground: [half: number, n: number][]; photo: [half: number, name: string][]; houses: number; sectors: Sector[] }
export interface Chart { half: number; map: THREE.Texture }
export interface Files { heights: Chart[]; photos: Chart[]; houses: Float32Array; sectors: Sector[] }
export const FIELDS = 12;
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
  return grids.map(([half, n]) => {
    const out = new Uint16Array(n * n);
    for (let y = 0; y < n; y += 1) { let sum = 0; for (let x = 0; x < n; x += 1) { sum += all[at]; at += 1; out[y * n + x] = THREE.DataUtils.toHalfFloat(sum / 20 + 20); } }
    const map = new THREE.DataTexture(out, n, n, THREE.RedFormat, THREE.HalfFloatType);
    map.minFilter = map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    return { half, map };
  });
};
const housesOf = (raw: ArrayBuffer, n: number): Float32Array => {
  const out = new Float32Array(n * FIELDS), seed = new Float32Array(raw, 0, n), one = (k: number, Kind: typeof Int16Array | typeof Uint16Array) => new Kind(raw, n * (4 + 2 * k), n), small = (k: number) => new Uint8Array(raw, n * (22 + k), n);
  const x = one(0, Int16Array), y = one(1, Int16Array), w = one(2, Uint16Array), d = one(3, Uint16Array), turn = one(4, Int16Array), base = one(5, Uint16Array), lo = one(6, Uint16Array), hi = one(7, Uint16Array), top = one(8, Uint16Array), i = small(0), j = small(1), kind = small(2);
  for (let k = 0; k < n; k += 1) out.set([x[k] / 2, y[k] / 2, w[k] / 10, d[k] / 10, base[k] / 20, lo[k] / 20, hi[k] / 20, top[k] / 20, (turn[k] * Math.PI) / 32768, seed[k], kind[k], i[k] + j[k] * 256], k * FIELDS);
  return out;
};
const picture = async (name: string): Promise<THREE.Texture> => {
  const bitmap = await createImageBitmap(new Blob([await (await read(`${name}.webp`)).arrayBuffer()], { type: "image/webp" }), { premultiplyAlpha: "none" }), map = new THREE.Texture(bitmap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 8;
  map.needsUpdate = true;
  map.onUpdate = () => { bitmap.close(); map.onUpdate = null; };
  return map;
};
export const files = async (): Promise<Files> => {
  const index: Index = await (await read("index.json")).json();
  const [ground, houses, ...maps] = await Promise.all([unzip("ground.bin"), unzip("houses.bin"), ...index.photo.map(([, name]) => picture(name))] as const);
  return { heights: heightsOf(ground, index.ground), houses: housesOf(houses, index.houses), sectors: index.sectors, photos: index.photo.map(([half], k) => ({ half, map: maps[k] as THREE.Texture })) };
};
