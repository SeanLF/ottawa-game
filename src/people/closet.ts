import * as THREE from "three";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import code from "three/examples/jsm/libs/basis/basis_transcoder.js?url";
import wasm from "three/examples/jsm/libs/basis/basis_transcoder.wasm?url";
import { onChip, upload } from "../core";
import { once } from "./once";

const loader = new KTX2Loader(new THREE.LoadingManager().setURLModifier((url) => (url.endsWith("basis_transcoder.js") ? code : url.endsWith("basis_transcoder.wasm") ? wasm : url)));
let ready = false;
export const sheet = (id: string): Promise<THREE.Texture> => once(`sheet ${id}`, async () => {
  const chip = onChip();
  if (!chip) throw new Error("clothes asked for before there is a renderer");
  if (!ready) { ready = true; loader.detectSupport(chip); }
  const t = await loader.loadAsync(`/models/folk/${id}.ktx2`);
  t.anisotropy = 8;
  t.onUpdate = () => { t.mipmaps = []; t.onUpdate = null; };
  await upload(t);
  return t;
});
