import * as THREE from "three";
import { sheets } from "../green/sheets";
import { AGAIN, packed } from "../packed/packed";
import kinds from "./kinds.json";
import { MOST, zonesIn } from "./zones";

const SMALL = 512,
  blank = (): THREE.Texture => {
    const t = new THREE.DataArrayTexture(new Uint8Array(4 * kinds.length).fill(128), 1, 1, kinds.length);
    t.needsUpdate = true;
    return t;
  };
const uStone = { value: blank() },
  uStoneForm = { value: blank() },
  uStoneParts = { value: blank() },
  uStoneHere = { value: 0 };
let asked = false;
export const stonework = async () => {
  if (asked) return;
  asked = true;
  const [color, form, parts] = await Promise.all([
    packed<THREE.CompressedArrayTexture>("stone-color", true, AGAIN),
    packed<THREE.CompressedArrayTexture>("stone-form", false, AGAIN),
    sheets(
      { size: SMALL, pages: kinds.map((_, k) => ({ file: "/stone/parts.webp", top: k * SMALL })) },
      {
        ...AGAIN,
        generateMipmaps: false,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        anisotropy: 1,
      },
    ),
  ]);
  [uStone.value, uStoneForm.value, uStoneParts.value] = [color, form, parts];
  uStoneHere.value = 1;
};
export const pavingOf = (x0: number, y0: number, n: number, step: number) => {
  const { over, side } = zonesIn(x0, y0, n, step);
  return {
    side: { side: [side, MOST] as [Float32Array, number] },
    uniforms: { uOver: { value: new THREE.Vector4(...Array.from({ length: MOST }, (_, k) => over[k] ?? -1)) } },
  };
};
export const uniforms = { uStone, uStoneForm, uStoneParts, uStoneHere };
export const vertexHead = "attribute vec4 side; varying vec4 vSide;",
  vertexBody = "vSide = side;";
