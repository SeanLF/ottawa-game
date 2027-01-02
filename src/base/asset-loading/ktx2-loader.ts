import * as THREE from "three";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import code from "three/examples/jsm/libs/basis/basis_transcoder.js?url";
import wasm from "three/examples/jsm/libs/basis/basis_transcoder.wasm?url";
import { once } from "../core/load-once.ts";
import { chipped, onChip, upload } from "../core/runtime-globals.ts";
import { free } from "../drawing/free-after-upload.ts";
import { spare, tablet } from "../quality/settings.ts";
import { leanOf } from "./lean.ts";
import { HOME } from "./packed-folders.ts";

const REST = spare ? tablet.workerRestMs : 4000;
let loader: KTX2Loader | null = null,
  busy = 0,
  rest = 0;
const make = (): KTX2Loader => {
  const chip = onChip();
  if (!chip) throw new Error("a packed picture asked for before there is a renderer");
  return new KTX2Loader(
    new THREE.LoadingManager().setURLModifier((url) =>
      url.endsWith("basis_transcoder.js") ? code : url.endsWith("basis_transcoder.wasm") ? wasm : url,
    ),
  )
    .setWorkerLimit(spare ? tablet.workers : 4)
    .detectSupport(chip);
};
const halve = (t: THREE.CompressedTexture): void => {
  const [first, next] = t.mipmaps ?? [];
  if (
    !first ||
    !next ||
    Math.max(first.width, first.height) <= tablet.minHalveSize ||
    next.width % 4 ||
    next.height % 4
  )
    return;
  if (
    first.data instanceof Uint8Array &&
    first.data.buffer instanceof ArrayBuffer &&
    first.data.byteLength === first.data.buffer.byteLength
  )
    free(first.data as Uint8Array<ArrayBuffer>);
  t.mipmaps.shift();
  const depth = (t.image as { depth?: number }).depth;
  t.image = Object.assign({ width: next.width, height: next.height }, depth !== undefined && { depth });
};
const leave = (): void => {
  if (!busy) {
    loader?.dispose();
    loader = null;
  }
};
export const withKTX2 = async <T>(use: (reader: KTX2Loader) => Promise<T>): Promise<T> => {
  await chipped();
  loader ??= make();
  clearTimeout(rest);
  busy += 1;
  try {
    return await use(loader);
  } finally {
    busy -= 1;
    clearTimeout(rest);
    rest = window.setTimeout(leave, REST);
  }
};
const load = (url: string, look: Partial<THREE.Texture>, lean: boolean): Promise<THREE.CompressedTexture> =>
  withKTX2(async (reader) => {
    const wanted = lean && spare && tablet.dropTopMip ? leanOf(url) : url,
      t = (await reader.loadAsync(wanted)) as THREE.CompressedTexture;
    if (lean && wanted === url && spare && tablet.dropTopMip) halve(t);
    Object.assign(t, { anisotropy: spare ? tablet.anisotropy : 8, ...look });
    if (spare && lean) t.anisotropy = Math.min(t.anisotropy, tablet.anisotropy);
    return t;
  });
export const unpack = async (url: string, look: Partial<THREE.Texture> = {}, lean = true): Promise<THREE.Texture> => {
  const t = await load(url, look, lean);
  t.onUpdate = () => {
    t.mipmaps = [];
    t.onUpdate = null;
  };
  await upload(t);
  return t;
};
export const smallPacked = (url: string): Promise<THREE.CompressedTexture> => load(url, {}, false);
export const packed = <T extends THREE.Texture = THREE.Texture>(
  id: string,
  colour: boolean,
  look: Partial<THREE.Texture> = {},
): Promise<T> =>
  once(
    `packed ${id}`,
    () =>
      unpack(`/models/${HOME}/${id}.ktx2`, {
        colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace,
        ...look,
      }) as Promise<T>,
  );
export const AGAIN = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping } as const;
