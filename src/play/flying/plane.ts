import * as THREE from "three";
import { share } from "../../base/core/easing.ts";
import { moves } from "../../base/drawing/shader-nodes/moving-objects.ts";
import { kinds, shared } from "../../life/aircraft/airframe-geometry.ts";
import { paint } from "../../life/aircraft/look.ts";
import type { Drawer } from "../player/bike-rider.ts";
import type { Flyer } from "./flight-physics.ts";
import { aloft, slope } from "./model-helpers.ts";

const RED = new THREE.Color(0xc4281c),
  STATE = 3;
export const plane = async (scene: THREE.Scene, _row: Flyer): Promise<Drawer> => {
  const kind = (await kinds())[2],
    shape = shared(kind.body),
    all = new THREE.Group(),
    body = moves(new THREE.InstancedMesh(shape, paint(kind, "small"), 1));
  shape.setAttribute("coat", new THREE.InstancedBufferAttribute(new Float32Array([RED.r, RED.g, RED.b, STATE]), 4));
  body.setMatrixAt(0, new THREE.Matrix4());
  body.computeBoundingSphere();
  body.receiveShadow = true;
  all.add(body);
  all.name = "my plane";
  all.visible = false;
  scene.add(all);
  const { sits = [0, 0] } = kind;
  let tip = 0,
    sat = 0;
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) return;
    tip += (Math.max(-1.1, Math.min(0.9, slope(p, 22))) - tip) * share(4, dt);
    sat += (Number(p.z - p.under(p.x, p.y) < 0.4) - sat) * share(3, dt);
    aloft(all, p, tip + sits[0] * sat, p.lean, -sits[1] * sat);
  };
};
