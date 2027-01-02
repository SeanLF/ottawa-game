import * as THREE from "three";
import { sheetOf } from "../../../base/asset-loading/compressed-textures.ts";
import { AGAIN, unpack } from "../../../base/asset-loading/ktx2-loader.ts";
import { upload } from "../../../base/core/runtime-globals.ts";
import { spare, tablet } from "../../../base/quality/settings.ts";

const loader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none" });
export const picture = async (file: string, colour: boolean) => {
  const small = sheetOf(file),
    look = { ...AGAIN, colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace };
  if (small) return unpack(small, look, false);
  const bitmap = await loader.loadAsync(file),
    t = Object.assign(new THREE.Texture(bitmap), {
      ...look,
      anisotropy: spare ? tablet.anisotropy : 8,
      flipY: false,
    });
  await upload(t);
  bitmap.close();
  return t;
};
