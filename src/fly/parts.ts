import * as THREE from "three";
import type { Riding } from "../player/cycle";
import { type Act, dark, dress, figure } from "../player/figure";
import { years } from "../you/who";

interface About {
  id: string;
  poses: string;
  bones: number;
  frames: number;
  acts: Record<"broom", Act>;
}
/** His own body in the poses that `poses.mjs` baked, turned to x ahead. */
export const flying = async (floor: THREE.IUniform<number>) => {
  const { id, poses, bones, frames, acts }: About = await fetch("/models/folk/me-fly-1.json").then((r) => {
      if (!r.ok) throw new Error(`me-fly-1.json ${r.status}`);
      return r.json();
    }),
    me = await figure(id, bones, frames, floor, poses, false, false, false, "ride");
  me.whole.rotation.y = Math.PI / 2;
  return { me, acts };
};
/** A solid thing with its shadow on the ground below. */
export const solid = (
  g: THREE.BufferGeometry,
  floor: THREE.IUniform<number>,
  look: THREE.MeshStandardMaterialParameters = {},
): THREE.Group => {
  const whole = new THREE.Group(),
    body = new THREE.Mesh(
      g,
      dress(
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, ...look }),
        false,
        { uFloor: floor },
        false,
      ),
    ),
    shade = new THREE.Mesh(g, dress(dark(), true, { uFloor: floor }, false));
  body.receiveShadow = shade.receiveShadow = true;
  shade.frustumCulled = false;
  whole.add(body, shade);
  return whole;
};
const up = new THREE.Vector3(0, 1, 0),
  side = new THREE.Vector3(0, 0, 1),
  ahead = new THREE.Vector3(1, 0, 0),
  nose = new THREE.Quaternion(),
  roll = new THREE.Quaternion();
/** Puts a thing into the air: the nose up by so many radians, and leaned into the bend. */
export const aloft = (all: THREE.Object3D, p: Riding, tip: number, lean: number, bob: number): void => {
  all.scale.setScalar(years().size);
  all.position.set(p.x, p.z + bob, -p.y);
  all.quaternion
    .setFromAxisAngle(up, p.face)
    .multiply(nose.setFromAxisAngle(side, tip))
    .multiply(roll.setFromAxisAngle(ahead, lean));
};
/** The slope of his way, in radians. */
export const slope = ({ rise = 0, ahead: v }: Riding, least: number): number =>
  Math.atan2(rise, Math.max(least, Math.abs(v)));
export const eased = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
