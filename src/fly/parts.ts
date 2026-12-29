import * as THREE from "three";
import type { Riding } from "../player/cycle";
import { type Act, figure } from "../player/figure";
import { moves } from "../draw/blocks/moves.ts";
import { years } from "../you/who";

interface About {
  id: string;
  poses: string;
  bones: number;
  frames: number;
  acts: Record<"broom", Act>;
}
export const flying = async () => {
  const { id, poses, bones, frames, acts }: About = await fetch("/models/folk/me-fly-1.json").then((r) => {
      if (!r.ok) throw new Error(`me-fly-1.json ${r.status}`);
      return r.json();
    }),
    me = await figure(id, bones, frames, { value: 0 }, poses, false, false, false, "ride");
  me.whole.rotation.y = Math.PI / 2;
  return { me, acts };
};
export const solid = (g: THREE.BufferGeometry, look: THREE.MeshStandardMaterialParameters = {}): THREE.Group => {
  const whole = new THREE.Group(),
    body = moves(
      new THREE.Mesh(
        g,
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, ...look }),
      ),
    );
  body.receiveShadow = true;
  whole.add(body);
  return whole;
};
const up = new THREE.Vector3(0, 1, 0),
  side = new THREE.Vector3(0, 0, 1),
  ahead = new THREE.Vector3(1, 0, 0),
  nose = new THREE.Quaternion(),
  roll = new THREE.Quaternion();
export const aloft = (all: THREE.Object3D, p: Riding, tip: number, lean: number, bob: number): void => {
  all.scale.setScalar(years().size);
  all.position.set(p.x, p.z + bob, -p.y);
  all.quaternion
    .setFromAxisAngle(up, p.face)
    .multiply(nose.setFromAxisAngle(side, tip))
    .multiply(roll.setFromAxisAngle(ahead, lean));
};
export const slope = ({ rise = 0, ahead: v }: Riding, least: number): number =>
  Math.atan2(rise, Math.max(least, Math.abs(v)));
export const eased = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
