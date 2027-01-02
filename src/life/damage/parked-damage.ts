import * as THREE from "three";
import type { Span } from "../../base/core/solid-volume.ts";
import type { Yard } from "../traffic/vehicle-renderer.ts";
import type { Car, Shell } from "./dents-and-panes.ts";

export interface Standing extends Car, Shell {
  dx: number;
  dy: number;
  kind: number;
  draw: number;
  paint: number;
  yard: Yard;
  rings?: number;
  bare?: boolean;
  span?: Span;
}
const groups = new Map<string, readonly Standing[]>(),
  place = new THREE.Matrix4(),
  tone = new THREE.Vector4(),
  bounds = new THREE.Box3();
export const parkedSpan = (
  { yard, kind }: Pick<Standing, "yard" | "kind">,
  matrix: THREE.Matrix4,
): Span | undefined => {
  const box = yard.cars.getBoundingBoxAt(yard.shapeAt[kind * 2], bounds);
  if (!box || box.isEmpty()) return undefined;
  box.applyMatrix4(matrix);
  return { bottom: box.min.y, top: box.max.y };
};
export const standsIn = (owner: string, all: readonly Standing[]): void => {
  groups.set(owner, all);
};
export const standing = (): Standing[] => [...groups.values()].flat();
export const stands = (car: object): Standing | undefined => {
  for (const all of groups.values()) for (const one of all) if (one === car) return one;
  return undefined;
};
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
