import * as THREE from "three";
import { packed } from "../../../base/asset-loading/ktx2-loader.ts";
import { spare, tablet } from "../../../base/quality/settings.ts";

export interface Index {
  ground: [half: number, n: number][];
  photo: [half: number, name: string][];
  canopy: [half: number, name: string];
}
interface Chart {
  half: number;
  map: THREE.Texture;
}
export interface Files {
  heights: Chart[];
  photos: Chart[];
  canopy: Chart;
}
const HOME = "/models/far/";

const read = async (name: string): Promise<Response> => {
  const r = await fetch(HOME + name);
  if (!r.ok) throw new Error(`${name} ${r.status}`);
  return r;
};
const unzip = async (name: string): Promise<ArrayBuffer> =>
  new Response(((await read(name)).body as ReadableStream).pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
const heightsOf = (raw: ArrayBuffer, grids: Index["ground"]): Chart[] => {
  const all = new Int16Array(raw);
  let at = 0;
  return grids.slice(0, 1).map(([half, n]) => {
    const out = new Uint16Array(n * n);
    for (let y = 0; y < n; y += 1) {
      let sum = 0;
      for (let x = 0; x < n; x += 1) {
        sum += all[at];
        at += 1;
        out[y * n + x] = THREE.DataUtils.toHalfFloat(sum / 20 + 20);
      }
    }
    const map = new THREE.DataTexture(out, n, n, THREE.RedFormat, THREE.HalfFloatType);
    map.minFilter = map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    return { half, map };
  });
};
const picture = async (name: string): Promise<THREE.Texture> => {
  const resize = spare
    ? { resizeWidth: tablet.farCanopySize, resizeHeight: tablet.farCanopySize, resizeQuality: "medium" as const }
    : {};
  const bitmap = await createImageBitmap(
      new Blob([await (await read(`${name}.webp`)).arrayBuffer()], { type: "image/webp" }),
      { premultiplyAlpha: "none", colorSpaceConversion: "none", ...resize },
    ),
    map = new THREE.Texture(bitmap);
  map.format = THREE.RedFormat;
  map.flipY = false;
  map.anisotropy = spare ? tablet.anisotropy : 8;
  map.needsUpdate = true;
  map.onUpdate = () => {
    bitmap.close();
    map.onUpdate = null;
  };
  return map;
};
export const files = async (): Promise<Files> => {
  const index: Index = await (await read("index-7.json")).json();
  const [ground, canopy, ...maps] = await Promise.all([
    unzip("ground-5.bin"),
    picture(index.canopy[1]),
    ...index.photo.map(([, name]) => packed(`models-far-${name}`, true)),
  ] as const);
  return {
    heights: heightsOf(ground, index.ground),
    canopy: { half: index.canopy[0], map: canopy },
    photos: index.photo.map(([half], k) => ({ half, map: maps[k] as THREE.Texture })),
  };
};
