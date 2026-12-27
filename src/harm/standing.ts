import * as THREE from "three";
import type { Yard } from "../traffic/wheels";
import type { Car, Shell } from "./harm.ts";

/** A car nobody sits in: in a driveway, or where he left it. `kind` and `draw` say where its yard keeps it, `paint` is packed as the shader wants it, `rings` is when its alarm went off. */
export interface Standing extends Car, Shell {
  dx: number;
  dy: number;
  kind: number;
  draw: number;
  paint: number;
  yard: Yard;
  rings?: number /** A truck without its load. */;
  bare?: boolean;
}
const groups = new Map<string, readonly Standing[]>(),
  place = new THREE.Matrix4(),
  tone = new THREE.Vector4();
/** Each owner puts in the ones that are drawn now, again whenever that changes. */
export const standsIn = (owner: string, all: readonly Standing[]): void => {
  groups.set(owner, all);
};
export const standing = (): Standing[] => [...groups.values()].flat();
export const stands = (car: object): Standing | undefined => {
  for (const all of groups.values()) for (const one of all) if (one === car) return one;
  return undefined;
};
/** After a blow: a car that stands is drawn anew, and its alarm goes off. One that drives is drawn in every picture anyway. */
export const jolted = (car: object, t: number): void => {
  const one = stands(car);
  if (!one) return;
  const { yard, draw, kind, paint, harm } = one;
  one.rings = t;
  yard.cars.getMatrixAt(draw, place);
  yard.cars.getColorAt(draw, tone);
  tone.x = yard.harm.stain(draw, kind, paint, harm, place);
  yard.cars.setColorAt(draw, tone);
};
