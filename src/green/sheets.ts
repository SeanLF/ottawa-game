import * as THREE from "three";
import { upload } from "../core/core";
import { spare, tablet } from "../detail/settings";

const loader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none" });
export const picture = async (file: string, colour: boolean) => {
  const bitmap = await loader.loadAsync(file),
    t = Object.assign(new THREE.Texture(bitmap), {
      colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: spare ? tablet.anisotropy : 8,
      flipY: false,
    });
  await upload(t);
  bitmap.close();
  return t;
};
