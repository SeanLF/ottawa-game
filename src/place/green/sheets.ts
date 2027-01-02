import * as THREE from "three";
import { upload } from "../../base/core/core.ts";
import { spare, tablet } from "../../base/detail/settings.ts";
import { sheetOf } from "../../base/packed/holding.ts";
import { AGAIN, unpack } from "../../base/packed/packed.ts";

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
