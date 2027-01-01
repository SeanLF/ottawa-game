import { type DataTexture, RGFormat } from "three";

const RGBA = 4,
  BLUE = 2;
export const firstTwo = (rgba: Uint8Array): Uint8Array<ArrayBuffer> => {
  const out = new Uint8Array(rgba.length / 2);
  for (let k = 0; k < out.length; k += 2) {
    out[k] = rgba[k * 2];
    out[k + 1] = rgba[k * 2 + 1];
  }
  return out;
};
export const hasBlue = (rgba: Uint8Array): boolean => {
  for (let k = BLUE; k < rgba.length; k += RGBA) if (rgba[k]) return true;
  return false;
};
export const halved = <T extends DataTexture>(picture: T): T => {
  const { data, width, height } = picture.image as { data: Uint8Array; width: number; height: number };
  picture.image = { data: firstTwo(data), width, height };
  picture.format = RGFormat;
  return picture;
};
