import * as THREE from "three";
import { dark, dress } from "../player/figure";
import type { Drawer } from "../player/cycle";
import { paint } from "../planes/look";
import { kinds, shared } from "../planes/shapes";
import type { Flyer } from "./flight.ts";
import { aloft, eased, slope } from "./parts";

/** Red wings and tail on a white hull; the last number says that the wheels are out and the engine runs, see `look.ts`. */
const RED = new THREE.Color(0xc4281c),
  STATE = 3;
/** The small high-wing plane of the airport, with him inside. */
export const plane = async (scene: THREE.Scene, _row: Flyer): Promise<Drawer> => {
  const floor = { value: 0 },
    kind = (await kinds())[2],
    shape = shared(kind.body),
    all = new THREE.Group(),
    body = new THREE.InstancedMesh(shape, paint(kind, "small"), 1),
    shade = new THREE.Mesh(shape, dress(dark(), true, { uFloor: floor }, false));
  shape.setAttribute("coat", new THREE.InstancedBufferAttribute(new Float32Array([RED.r, RED.g, RED.b, STATE]), 4));
  body.setMatrixAt(0, new THREE.Matrix4());
  body.frustumCulled = shade.frustumCulled = false;
  body.receiveShadow = shade.receiveShadow = true;
  all.add(body, shade);
  all.name = "my plane";
  all.visible = false;
  scene.add(all);
  const { sits = [0, 0] } = kind;
  let tip = 0,
    sat = 0;
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) return;
    tip += (Math.max(-1.1, Math.min(0.9, slope(p, 22))) - tip) * eased(4, dt);
    floor.value = p.under(p.x, p.y);
    sat += (Number(p.z - floor.value < 0.4) - sat) * eased(3, dt);
    aloft(all, p, tip + sits[0] * sat, p.lean, -sits[1] * sat);
  };
};
