import * as THREE from "three";
import { onChip, opaque, upload } from "../core/runtime-globals.ts";
import { spare, tablet } from "../quality/settings.ts";
import { empty } from "./compressed-textures.ts";
import { fill } from "./fill.ts";

export const photo = async (src: string, size = 0): Promise<THREE.Texture> => {
  if (!onChip()?.extensions.has("WEBGL_compressed_texture_astc")) return opaque(src, true, { size });
  const t = empty({
    colorSpace: THREE.SRGBColorSpace,
    anisotropy: spare ? tablet.anisotropy : 8,
  });
  await fill(t, src, { size });
  await upload(t);
  return t;
};
