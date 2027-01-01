import type { MeshoptSimplifier } from "meshoptimizer";
import * as THREE from "three";
import { shareOf } from "../draw/drawn.ts";
import drawn from "../draw/drawn.json" with { type: "json" };
import { unseen } from "./marks.ts";
import rules from "./thin.json" with { type: "json" };
import { metresOf, sharing } from "./shade-mesh.ts";

export interface Thin {
  from: number;
  geometry: THREE.BufferGeometry;
}
const { middle } = drawn;
const SIDES = ["color", "normal"] as const;
const sidesOf = (shape: THREE.BufferGeometry): { list: Float32Array; width: number } => {
  const all = SIDES.flatMap((name) => shape.getAttribute(name) ?? []),
    { count } = shape.attributes.position,
    width = all.length * 3,
    list = new Float32Array(count * width);
  for (const [n, a] of all.entries())
    for (let k = 0; k < count; k += 1)
      for (let c = 0; c < 3; c += 1) list[k * width + n * 3 + c] = a.getComponent(k, c);
  return { list, width };
};
export const thins = (file: string): boolean => rules.models.includes(file);
export const thinner = (
  simplifier: typeof MeshoptSimplifier,
  shape: THREE.BufferGeometry,
  place: THREE.Matrix4,
  keep: (thin: THREE.BufferGeometry) => THREE.BufferGeometry = (thin) => thin,
): Thin[] => {
  if (!shape.index) return [];
  const metres = metresOf(shape, place),
    { list, width } = sidesOf(shape),
    out: Thin[] = [];
  let last = Uint32Array.from(shape.index.array);
  for (const error of rules.errors) {
    const weights = Array.from({ length: width }, () => error / rules.change),
      [kept] = simplifier.simplifyWithAttributes(last, metres, 3, list, width, weights, null, 0, error, [
        "ErrorAbsolute",
      ]);
    if (!kept.length || kept.length > last.length * rules.worth) continue;
    last = kept.slice();
    out.push({ from: unseen(error), geometry: keep(sharing(shape, last)) });
  }
  return out;
};
export interface Thinned {
  whole: THREE.BufferGeometry;
  thin: readonly Thin[];
}
export const thinAt = ({ whole, thin }: Thinned, away: number, share: number): THREE.BufferGeometry =>
  thin.findLast(({ from }) => away > from * share)?.geometry ?? whole;
const ball = new THREE.Sphere(),
  eye = new THREE.Vector3();
export const thinnedFor = (thing: THREE.Object3D, me: { x: number; y: number; z: number }, high: number): void => {
  const share = shareOf(middle, high);
  eye.set(me.x, me.z, -me.y);
  for (const piece of thing.children) {
    const thinned = piece.userData.thin as Thinned | undefined;
    if (!thinned || !(piece instanceof THREE.Mesh) || !thinned.whole.boundingSphere) continue;
    ball.copy(thinned.whole.boundingSphere).applyMatrix4(piece.matrixWorld);
    piece.geometry = thinAt(thinned, ball.distanceToPoint(eye), share);
  }
};
