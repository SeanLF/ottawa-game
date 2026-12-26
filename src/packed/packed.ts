import * as THREE from "three";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import code from "three/examples/jsm/libs/basis/basis_transcoder.js?url";
import wasm from "three/examples/jsm/libs/basis/basis_transcoder.wasm?url";
import { onChip, upload } from "../core";
import { lean, tablet } from "../detail/settings";
import { once } from "../people/once";
import { HOME } from "./home";

const REST = lean ? tablet.workerRestMs : 4000;
let loader: KTX2Loader | null = null, busy = 0, rest = 0;
const make = (): KTX2Loader => {
  const chip = onChip();
  if (!chip) throw new Error("a packed picture asked for before there is a renderer");
  return new KTX2Loader(new THREE.LoadingManager().setURLModifier((url) => (url.endsWith("basis_transcoder.js") ? code : url.endsWith("basis_transcoder.wasm") ? wasm : url))).setWorkerLimit(lean ? tablet.workers : 4).detectSupport(chip);
};
/** The unpackers hold 17 MB each and more after a large sheet, so they go when nobody has asked for a while. */
const leave = (): void => { if (!busy) { loader?.dispose(); loader = null; } };
/** A picture that stays packed on the chip, at a quarter of the memory. Nothing of it stays in the page. */
export const unpack = async (url: string, look: Partial<THREE.Texture> = {}): Promise<THREE.Texture> => {
  loader ??= make();
  clearTimeout(rest);
  busy += 1;
  try {
    const t = Object.assign(await loader.loadAsync(url) as THREE.CompressedTexture, { anisotropy: 8, ...look });
    t.onUpdate = () => { t.mipmaps = []; t.onUpdate = null; };
    await upload(t);
    return t;
  } finally {
    busy -= 1;
    clearTimeout(rest);
    rest = window.setTimeout(leave, REST);
  }
};
/** A picture of list.mjs. Everybody who asks for the same one gets the same one. */
export const packed = <T extends THREE.Texture = THREE.Texture>(id: string, colour: boolean, look: Partial<THREE.Texture> = {}): Promise<T> => once(`packed ${id}`, () => unpack(`/models/${HOME}/${id}.ktx2`, { colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace, ...look }) as Promise<T>);
export const AGAIN = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping } as const;
