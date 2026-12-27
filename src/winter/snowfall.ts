import * as THREE from "three";
import { attribute, cameraViewMatrix, max, mod, smoothstep, step, uniform, vec3, vec4 } from "three/tsl";
import { uni } from "../core/core";
import { billboard, each, pieces } from "../draw/blocks/billboard.ts";
import { now } from "../draw/blocks/now.ts";

export const dry = { value: new THREE.Matrix4().makeScale(0, 0, 0).setPosition(2, 2, 2) };
const SHELTER =
  "uniform mat4 uDry; float falls(vec3 p) { vec3 q = abs((uDry * vec4(p, 1.0)).xyz); return step(1.0, max(q.x, max(q.y, q.z))); }";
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
    inside = uniform(dry.value).mul(vec4(place, 1)).xyz.abs(),
    falls = step(1, max(inside.x, max(inside.y, inside.z))),
    depth = cameraViewMatrix.mul(vec4(place, 1)).z.negate();
  const m = new THREE.Mesh(pieces(COUNT, { seat: each(new Float32Array(COUNT * 3).map(Math.random), 3) }));
  Object.assign(
    m,
    billboard("snow", {
      place,
      size: own.mul(7).fract().mul(0.031).add(0.025),
      shows: falls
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

const DROPS = 2600,
  NEAR = 22,
  LONG = 0.42,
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
  g.setAttribute("end", new THREE.BufferAttribute(end, 1));
  const much = { value: 0 },
    m = new THREE.LineSegments(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uT: uni.uT, uMe: uni.uMe, uNight: uni.uNight, uDry: dry, much },
        vertexShader: `uniform float uT; uniform vec3 uMe; uniform float much; attribute float end; varying float a; ${SHELTER}
void main() { float own = fract(position.x * 71.3 + position.z * 13.7); vec3 p = position * ${NEAR}.0; p.y -= uT * ${FAST.toFixed(1)} * (0.85 + 0.3 * own); p.x += uT * 0.9; vec3 eye = vec3(uMe.x, uMe.z, -uMe.y); p = mod(p - eye, ${NEAR}.0) - ${NEAR / 2}.0 + eye; vec4 v0 = viewMatrix * vec4(p, 1.0); p.y += end * ${LONG}; p.x -= end * ${(LONG * 0.1).toFixed(3)};
a = falls(p) * step(own, much) * smoothstep(0.5, 1.6, -v0.z) * (1.0 - smoothstep(7.0, 10.5, -v0.z)) * (1.0 - 0.6 * end); gl_Position = a > 0.0 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
        fragmentShader:
          "uniform float uNight; varying float a; void main() { gl_FragColor = vec4(vec3(mix(0.82, 0.5, uNight)), a * 0.34); }",
      }),
    );
  m.frustumCulled = false;
  m.renderOrder = 20;
  m.visible = false;
  scene.add(m);
  return (amount: number) => {
    much.value = 0.25 + amount * 0.75;
    m.visible = amount > 0.01;
  };
};
