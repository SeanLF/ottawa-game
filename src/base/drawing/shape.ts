import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  Color,
  type ColorRepresentation,
  CylinderGeometry,
  Quaternion,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type Size = readonly [x: number, y: number, z: number];
type Point = Vector3 | Size;
export type Form = {
  at?: Size;
  turn?: Size;
  sides?: number;
  open?: boolean;
};
type Span = {
  end?: number;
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
export const paint = (geometry: BufferGeometry, colour: ColorRepresentation): BufferGeometry => {
  const c = new Color(colour),
    count = geometry.getAttribute("position").count,
    rgb = new Float32Array(count * 3);
  for (let k = 0; k < count; k += 1) rgb.set([c.r, c.g, c.b], k * 3);
  return geometry.setAttribute("color", new BufferAttribute(rgb, 3));
};
export const rodBetween = (
  from: Point,
  to: Point,
  radius: number,
  { end = radius, sides = 8, open = false }: Span = {},
): BufferGeometry => {
  const a = from instanceof Vector3 ? from : new Vector3(...from),
    b = to instanceof Vector3 ? to : new Vector3(...to),
    way = b.clone().sub(a),
    mid = a.clone().add(b).multiplyScalar(0.5);
  return new CylinderGeometry(end, radius, way.length(), sides, 1, open)
    .applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.normalize()))
    .translate(mid.x, mid.y, mid.z);
};
export const join = (parts: BufferGeometry[]): BufferGeometry => {
  const made = mergeGeometries(parts);
  if (!made) throw new Error("shapes do not fit together");
  return made;
};
