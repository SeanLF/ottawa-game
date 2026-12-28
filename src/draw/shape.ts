import { BoxGeometry, type BufferGeometry, CylinderGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type Size = readonly [x: number, y: number, z: number];
export type Form = {
  at?: Size;
  turn?: Size;
  sides?: number;
  open?: boolean;
};
export const box = ([wide, high, deep]: Size, { at = [0, 0, 0], turn = [0, 0, 0] }: Form = {}): BufferGeometry =>
  new BoxGeometry(wide, high, deep).rotateZ(turn[2]).rotateX(turn[0]).rotateY(turn[1]).translate(at[0], at[1], at[2]);
export const rod = (
  top: number,
  bottom: number,
  high: number,
  { at = [0, 0, 0], turn = [0, 0, 0], sides = 12, open = false }: Form = {},
): BufferGeometry =>
  new CylinderGeometry(top, bottom, high, sides, 1, open)
    .rotateZ(turn[2])
    .rotateX(turn[0])
    .rotateY(turn[1])
    .translate(at[0], at[1], at[2]);
export const join = (parts: BufferGeometry[]): BufferGeometry => {
  const made = mergeGeometries(parts);
  if (!made) throw new Error("shapes do not fit together");
  return made;
};
