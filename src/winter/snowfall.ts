import * as THREE from "three";
import { uni } from "../core/core";
import { shared } from "../buildings/facade.glsl.ts";
import { warm } from "./slush";
import rules from "./winter.json";

/** Turns a place into the room that stays dry, from -1 to 1 along each side: the bus he sits in. Nothing is dry while it moves everything out of there. */
export const dry = { value: new THREE.Matrix4().makeScale(0, 0, 0).setPosition(2, 2, 2) };
const SHELTER =
  "uniform mat4 uDry; float falls(vec3 p) { vec3 q = abs((uDry * vec4(p, 1.0)).xyz); return step(1.0, max(q.x, max(q.y, q.z))); }";
const COUNT = 5200,
  BOX = 34;
export const snowfall = (scene: THREE.Scene) => {
  const g = new THREE.BufferGeometry(),
    at = new Float32Array(COUNT * 3).map(() => Math.random());
  g.setAttribute("position", new THREE.BufferAttribute(at, 3));
  const much = { value: 0 },
    m = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { ...uni, uDry: dry, much, scale: { value: 1 } },
        vertexShader: `${shared} uniform float uFloor; uniform float much; uniform float scale; varying float a; varying float lit; ${warm} ${SHELTER}
void main() { float own = fract(position.x * 71.3 + position.z * 13.7); vec3 p = position * ${BOX}.0; p.y -= uT * (0.9 + 0.7 * own); p.x += uT * 0.45 + sin(uT * (0.6 + own) + own * 40.0) * 0.5; p.z += cos(uT * (0.5 + own) + own * 60.0) * 0.5;
vec3 eye = vec3(uMe.x, uMe.z, -uMe.y); p = mod(p - eye, ${BOX}.0) - ${BOX / 2}.0 + eye; float roof = uFloor + ${rules.shield.high.toFixed(2)} + 0.25 * sin(p.x * 0.5) * cos(p.z * 0.4), under = p.y - roof, held = dreamAt(vec2(p.x, -p.z)) * step(under, ${rules.shield.spark.toFixed(2)}); held *= held > 0.0 ? smoothstep(0.4, 0.8, warmAt(vec2(p.x, -p.z))) : 0.0; lit = held * step(0.0, under); vec4 v = viewMatrix * vec4(p, 1.0); a = falls(p) * (1.0 - held * step(under, 0.0)) * step(own, much) * smoothstep(0.6, 2.0, -v.z) * (1.0 - smoothstep(11.0, 17.0, -v.z)); gl_Position = projectionMatrix * v; gl_PointSize = scale * (0.018 + 0.022 * fract(own * 7.0)) * (1.0 + 0.9 * lit) / max(-v.z, 0.5); if (a < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
        fragmentShader:
          "uniform float uNight; varying float a; varying float lit; void main() { float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(mix(vec3(mix(1.0, 0.45, uNight)), vec3(1.0, 0.86, 0.58), lit), a * mix(0.85, 1.0, lit) * smoothstep(0.5, 0.2, r)); }",
      }),
    );
  m.frustumCulled = false;
  m.renderOrder = 20;
  m.visible = false;
  scene.add(m);
  return (amount: number, pixels: number) => {
    much.value = amount;
    m.visible = amount > 0.01;
    (m.material as THREE.ShaderMaterial).uniforms.scale.value = pixels;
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
