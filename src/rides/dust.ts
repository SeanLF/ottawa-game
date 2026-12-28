import * as THREE from "three/webgpu";
import {
  attribute,
  cameraProjectionMatrix,
  float,
  mix,
  modelViewMatrix,
  screenSize,
  smoothstep,
  step,
  uniform,
  uv,
  varying,
  vec3,
  vec4,
} from "three/tsl";
import { pieces } from "../draw/blocks/billboard.ts";
import { now } from "../draw/blocks/now.ts";

const MOST = 320,
  FALL = 5.2;
export const dust = (scene: THREE.Scene, colour = 0xf4f7fb, big = 1) => {
  const rootData = new Float32Array(MOST * 3),
    wayData = new Float32Array(MOST * 3),
    bornData = new Float32Array(MOST * 2).fill(-99),
    root = new THREE.InstancedBufferAttribute(rootData, 3).setUsage(THREE.DynamicDrawUsage),
    way = new THREE.InstancedBufferAttribute(wayData, 3).setUsage(THREE.DynamicDrawUsage),
    born = new THREE.InstancedBufferAttribute(bornData, 2).setUsage(THREE.DynamicDrawUsage),
    geometry = pieces(MOST, { root, way, born }),
    at = attribute<"vec3">("root", "vec3"),
    move = attribute<"vec3">("way", "vec3"),
    since = attribute<"vec2">("born", "vec2"),
    t = now.time.sub(since.x),
    k = t.div(since.y.max(0.01)),
    alive = step(0, t).mul(step(1, k).oneMinus()),
    left = k.oneMinus().max(0).mul(alive),
    fall = FALL / big,
    drift = k.mul(-0.3).add(1),
    flown = at.add(move.mul(t).mul(drift)),
    place = vec3(
      flown.x,
      flown.y
        .sub(
          float(fall * 0.5)
            .mul(t)
            .mul(t),
        )
        .max(at.y),
      flown.z,
    ),
    depth = modelViewMatrix.mul(vec4(place, 1)).z.negate().max(0.0001),
    up = cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y,
    across = depth.mul(2).div(up.mul(screenSize.y)),
    size = float(0.07).add(k.mul(0.3)).mul(big).mul(up).mul(500).div(depth.max(0.4)).mul(across).mul(alive),
    tone = uniform(new THREE.Color(colour)),
    material = new THREE.SpriteNodeMaterial();
  material.positionNode = place;
  material.scaleNode = size;
  material.colorNode = tone.mul(mix(float(1), float(0.22), now.night));
  const d = uv().sub(0.5).mul(2).length();
  material.opacityNode = smoothstep(0.1, 1, d).oneMinus().mul(varying(left)).mul(0.62);
  Object.assign(material, { transparent: true, depthWrite: false, fog: false, blending: THREE.NormalBlending });
  const cloud = new THREE.Mesh(geometry, material);
  Object.assign(cloud, { name: "dust", frustumCulled: false, visible: false });
  scene.add(cloud);
  const sets = [root, way, born];
  let next = 0,
    last = -99;
  return {
    throw: (x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number): void => {
      rootData.set([x, z, -y], next * 3);
      wayData.set([vx, vz, -vy], next * 3);
      bornData.set([now.time.value, life], next * 2);
      next = (next + 1) % MOST;
      last = Math.max(last, now.time.value + life);
      for (const a of sets) a.needsUpdate = true;
    },
    step: (): void => {
      cloud.visible = now.time.value < last;
    },
  };
};
