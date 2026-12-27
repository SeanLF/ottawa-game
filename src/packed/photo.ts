import * as THREE from "three";
import { onChip, opaque, upload } from "../core/core";
import { spare, tablet } from "../detail/settings";
import { free } from "../draw/onecopy";
import { packedLevels } from "../draw/pixels";

/** A photo from the city's data, packed in the page when the chip can read ASTC, at a quarter of the memory. */
export const photo = async (src: string, size = 0): Promise<THREE.Texture> => {
  if (!onChip()?.extensions.has("WEBGL_compressed_texture_astc")) return opaque(src, true, { size });
  const levels = await packedLevels(src, { size, flip: true }),
    t = new THREE.CompressedTexture(levels, levels[0].width, levels[0].height, THREE.RGBA_ASTC_4x4_Format);
  Object.assign(t, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy: spare ? tablet.anisotropy : 8,
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  t.onUpdate = () => {
    levels.forEach(({ data }) => free(data));
    t.mipmaps = [];
    t.onUpdate = null;
  };
  await upload(t);
  return t;
};
