import * as THREE from "three";

export type Sector = [x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, start: number, count: number, over: number[]];
export interface Index { ground: [half: number, n: number][]; photo: [half: number, name: string][]; canopy: [half: number, name: string]; ways: [half: number, name: string]; houses: number; sectors: Sector[] }
export interface Chart { half: number; map: THREE.Texture }
export interface Files { heights: Chart[]; photos: Chart[]; canopy: Chart; ways: Chart; houses: Float32Array; sectors: Sector[] }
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
  const bytes = new Uint8Array(raw), out = new Float32Array(n * FIELDS), SMALL = n * 16;
  const wide = (column: number, field: number, unit: number, running: boolean): void => {
    let sum = 0;
    for (let k = 0; k < n; k += 1) { const v = bytes[(2 * column) * n + k] | (bytes[(2 * column + 1) * n + k] << 8), signed = running && v > 32767 ? v - 65536 : v; sum = running ? sum + signed : v; out[k * FIELDS + field] = sum * unit; }
  };
  [[0, 0, 0.5], [1, 1, 0.5], [2, 2, 0.1], [3, 3, 0.1], [4, 4, 0.05], [5, 5, 0.05], [6, 6, 0.05], [7, 7, 0.05]].forEach(([column, field, unit]) => wide(column, field, unit, column < 2 || column === 4));
  const seeds = new DataView(raw, SMALL + n * 5);
  let own = 0;
  for (let k = 0; k < n; k += 1) {
    const o = k * FIELDS;
    out[o + 7] += out[o + 6];
    out[o + 8] = (bytes[SMALL + k] * Math.PI) / 256;
    if (bytes[SMALL + 4 * n + k]) { out[o + 9] = seeds.getFloat32(own * 4, true); own += 1; } else out[o + 9] = (k * 0.61803 % 1) * 97;
    out[o + 10] = bytes[SMALL + 3 * n + k];
    out[o + 11] = bytes[SMALL + n + k] + bytes[SMALL + 2 * n + k] * 256;
  }
  return out;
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
  const index: Index = await (await read("index-4.json")).json();
  const [ground, houses, canopy, ways, ...maps] = await Promise.all([unzip("ground.bin"), unzip("houses-4.bin"), picture(index.canopy[1], true), picture(index.ways[1], true), ...index.photo.map(([, name]) => picture(name))] as const);
  return { heights: heightsOf(ground, index.ground), houses: housesOf(houses, index.houses), sectors: index.sectors, canopy: { half: index.canopy[0], map: canopy }, ways: { half: index.ways[0], map: ways }, photos: index.photo.map(([half], k) => ({ half, map: maps[k] as THREE.Texture })) };
};
