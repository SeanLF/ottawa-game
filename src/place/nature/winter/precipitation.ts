import * as THREE from "three";
import { attribute, cameraViewMatrix, max, mod, smoothstep, step, uniform, vec2, vec3, vec4 } from "three/tsl";
import type { Node } from "three/webgpu";
import { uni } from "../../../base/core/runtime-globals.ts";
import { billboard, each, pieces } from "../../../base/drawing/shader-nodes/billboard.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";

export const dry = { value: new THREE.Matrix4().makeScale(0, 0, 0).setPosition(2, 2, 2) };
type V3 = Node<"vec3">;
const falls = (place: V3) => {
  const inside = uniform(dry.value).mul(vec4(place, 1)).xyz.abs();
  return step(1, max(inside.x, max(inside.y, inside.z)));
};
const COUNT = 42000,
  BOX = 26;
export const snowfall = (scene: THREE.Scene) => {
  const much = uniform(0),
    seat = attribute<"vec3">("seat", "vec3"),
    own = seat.x.mul(71.3).add(seat.z.mul(13.7)).fract(),
    fallen = seat
      .mul(BOX)
      .add(
        vec3(
          now.time.mul(0.45).add(now.time.mul(own.add(0.6)).add(own.mul(40)).sin().mul(0.5)),
          now.time.mul(own.mul(0.7).add(0.9)).negate(),
          now.time.mul(own.add(0.5)).add(own.mul(60)).cos().mul(0.5),
        ),
      ),
    me = uniform(uni.uMe.value),
    eye = vec3(me.x, me.z, me.y.negate()),
    place = mod(fallen.sub(eye), BOX)
      .sub(BOX / 2)
      .add(eye),
    depth = cameraViewMatrix.mul(vec4(place, 1)).z.negate();
  const m = new THREE.Mesh(pieces(COUNT, { seat: each(new Float32Array(COUNT * 3).map(Math.random), 3) }));
  Object.assign(
    m,
    billboard("snow", {
      place,
      size: own.mul(7).fract().pow(2).mul(0.026).add(0.014),
      shows: falls(place)
        .mul(step(own, much))
        .mul(smoothstep(0.8, 2.6, depth))
        .mul(smoothstep(8, 13, depth).oneMinus()),
    }),
    { visible: false, name: "snow" },
  );
  scene.add(m);
  return (amount: number) => {
    much.value = amount;
    now.fresh.value = amount;
    m.visible = amount > 0.01;
  };
};

const DROPS = 40000,
  NEAR = 38,
  FAST = 9;
export const rainfall = (scene: THREE.Scene) => {
  const much = uniform(0),
    seat = attribute<"vec3">("seat", "vec3"),
    own = seat.x.mul(71.3).add(seat.z.mul(13.7)).fract(),
    me = uniform(uni.uMe.value),
    eye = vec3(me.x, me.z, me.y.negate()),
    fallen = seat.mul(NEAR).add(vec3(now.time.mul(0.7), now.time.mul(own.mul(0.3).add(0.85)).mul(-FAST), 0)),
    place = mod(fallen.sub(eye), NEAR)
      .sub(NEAR / 2)
      .add(eye),
    depth = cameraViewMatrix.mul(vec4(place, 1)).z.negate(),
    m = new THREE.Mesh(pieces(DROPS, { seat: each(new Float32Array(DROPS * 3).map(Math.random), 3) }));
  Object.assign(
    m,
    billboard("rain", {
      place,
      size: vec2(own.mul(0.006).add(0.007), own.mul(0.5).add(0.55)),
      shows: falls(place)
        .mul(step(own, much))
        .mul(smoothstep(0.7, 2, depth))
        .mul(smoothstep(13, 19, depth).oneMinus()),
    }),
    { visible: false, name: "rain" },
  );
  scene.add(m);
  return (amount: number) => {
    much.value = 0.2 + amount * 0.8;
    m.visible = amount > 0.01;
  };
};
