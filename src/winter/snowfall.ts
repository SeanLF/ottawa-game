import * as THREE from "three";
import { LineBasicNodeMaterial, type Node } from "three/webgpu";
import { attribute, cameraViewMatrix, max, mix, mod, smoothstep, step, uniform, varying, vec3, vec4 } from "three/tsl";
import { uni } from "../core/core";
import { billboard, each, pieces } from "../draw/blocks/billboard.ts";
import { now } from "../draw/blocks/now.ts";

export const dry = { value: new THREE.Matrix4().makeScale(0, 0, 0).setPosition(2, 2, 2) };
type V3 = Node<"vec3">;
const falls = (place: V3) => {
  const inside = uniform(dry.value).mul(vec4(place, 1)).xyz.abs();
  return step(1, max(inside.x, max(inside.y, inside.z)));
};
const COUNT = 5200,
  BOX = 34;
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
      size: own.mul(7).fract().mul(0.031).add(0.025),
      shows: falls(place as unknown as V3)
        .mul(step(own, much))
        .mul(smoothstep(0.6, 2, depth))
        .mul(smoothstep(11, 17, depth).oneMinus()),
    }),
    { visible: false, name: "snow" },
  );
  scene.add(m);
  return (amount: number) => {
    much.value = amount;
    m.visible = amount > 0.01;
  };
};

const DROPS = 5200,
  NEAR = 22,
  LONG = 1.1,
  FAST = 8.5;
export const rainfall = (scene: THREE.Scene) => {
  const g = new THREE.BufferGeometry(),
    at = new Float32Array(DROPS * 6),
    end = new Float32Array(DROPS * 2);
  for (let k = 0; k < DROPS; k += 1) {
    const p = [Math.random(), Math.random(), Math.random()];
    at.set([...p, ...p], k * 6);
    end.set([0, 1], k * 2);
  }
  g.setAttribute("position", new THREE.BufferAttribute(at, 3));
  g.setAttribute("tail", new THREE.BufferAttribute(end, 1));
  const much = uniform(0),
    look = new LineBasicNodeMaterial({ transparent: true, depthWrite: false }),
    seat = attribute<"vec3">("position", "vec3"),
    tail = attribute<"float">("tail", "float"),
    own = seat.x.mul(71.3).add(seat.z.mul(13.7)).fract(),
    me = uniform(uni.uMe.value),
    eye = vec3(me.x, me.z, me.y.negate()),
    fallen = seat.mul(NEAR).add(vec3(now.time.mul(0.9), now.time.mul(own.mul(0.3).add(0.85)).mul(-FAST), 0)),
    place = mod(fallen.sub(eye), NEAR)
      .sub(NEAR / 2)
      .add(eye),
    depth = cameraViewMatrix.mul(vec4(place, 1)).z.negate(),
    shows = falls(place as unknown as V3)
      .mul(step(own, much))
      .mul(smoothstep(0.5, 1.6, depth))
      .mul(smoothstep(8, 11, depth).oneMinus())
      .mul(tail.mul(0.6).oneMinus());
  look.positionNode = place.add(vec3(tail.mul(LONG * -0.1), tail.mul(LONG), 0));
  look.colorNode = vec3(mix(0.82, 0.5, now.night));
  look.opacityNode = varying(shows).mul(0.85);
  const m = new THREE.LineSegments(g, look);
  m.name = "rain";
  m.frustumCulled = false;
  m.renderOrder = 20;
  m.visible = false;
  scene.add(m);
  return (amount: number) => {
    much.value = 0.25 + amount * 0.75;
    m.visible = amount > 0.01;
  };
};
